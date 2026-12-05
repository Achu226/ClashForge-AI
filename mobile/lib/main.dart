import 'dart:convert';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_sign_in/google_sign_in.dart';

/// Settings screen. The floating bubble, screen capture and backend calls live in native Android code
/// (BubbleService.kt), because drawing over Clash of Clans needs an Android overlay service.
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  try {
    await Firebase.initializeApp(); // reads android/app/google-services.json
    _firebaseOk = true;
  } catch (_) {
    // no google-services.json yet: Google login is off, the app works as before (laptop data, no user)
  }
  runApp(const WarRoomApp());
}

var _firebaseOk = false;
Future<void>? _googleReady; // GoogleSignIn.initialize may run only once

const _channel = MethodChannel('warroom');
const _heroes = ['Barbarian King', 'Archer Queen', 'Grand Warden', 'Royal Champion', 'Minion Prince', 'Dragon Duke'];

// War-room palette: dark wood, trim in the linked account's Town Hall colour (gold until linked), green "go" buttons.
var _gold = const Color(0xFFF7C548);
var _goldDeep = const Color(0xFFB8860B);
const _thTrim = <int, (Color, Color)>{
  9: (Color(0xFF9EA7B3), Color(0xFF4B525C)), 10: (Color(0xFFE5533D), Color(0xFF8E2418)),
  11: (Color(0xFFF1E6C8), Color(0xFFA8925A)), 12: (Color(0xFF4FA3F7), Color(0xFF1D5FA8)),
  13: (Color(0xFF5FD3E0), Color(0xFF1F7F8C)), 14: (Color(0xFF7DD35A), Color(0xFF3E7F22)),
  15: (Color(0xFFB07CF2), Color(0xFF5E36A0)), 16: (Color(0xFFF2994A), Color(0xFFA2501A)),
  17: (Color(0xFFF7C548), Color(0xFF9C6B10)),
};
void _applyTownHallTrim(int th) {
  final trim = _thTrim[th.clamp(9, 17)]!;
  _gold = trim.$1;
  _goldDeep = trim.$2;
}
const _wood = Color(0xFF4A3220);
const _woodDark = Color(0xFF24170C);
const _ink = Color(0xFF140D07);
const _green = Color(0xFF6DBE2F);
const _greenDark = Color(0xFF3B7A10);
const _red = Color(0xFFD9452B);
const _redDark = Color(0xFF8A2212);

const _outline = [Shadow(offset: Offset(0, 2), color: Colors.black), Shadow(offset: Offset(1, 1), color: Colors.black)];
TextStyle _display(double size, [Color color = Colors.white]) =>
    TextStyle(fontFamily: 'LilitaOne', fontSize: size, color: color, shadows: _outline, letterSpacing: 0.5);

class WarRoomApp extends StatelessWidget {
  const WarRoomApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'ClashForge War Room',
        debugShowCheckedModeBanner: false,
        theme: ThemeData(
          colorScheme: ColorScheme.fromSeed(seedColor: _gold, brightness: Brightness.dark, primary: _gold),
          useMaterial3: true,
        ),
        home: !_firebaseOk
            ? const SettingsPage()
            : StreamBuilder<User?>(
                stream: FirebaseAuth.instance.authStateChanges(),
                builder: (_, s) => s.connectionState == ConnectionState.waiting
                    ? const Scaffold(backgroundColor: _woodDark, body: Center(child: CircularProgressIndicator()))
                    : s.data == null
                        ? const LoginPage()
                        : const SettingsPage(),
              ),
      );
}

/// Sign in with Google (Firebase). The War Room then keeps this user's data in Supabase.
class LoginPage extends StatefulWidget {
  const LoginPage({super.key});

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  bool _busy = false;
  String _note = '';

  Future<void> _signIn() async {
    setState(() {
      _busy = true;
      _note = '';
    });
    try {
      await (_googleReady ??= GoogleSignIn.instance.initialize()); // web client id: from google-services.json
      final account = await GoogleSignIn.instance.authenticate();
      final idToken = account.authentication.idToken;
      await FirebaseAuth.instance.signInWithCredential(GoogleAuthProvider.credential(idToken: idToken));
      // authStateChanges swaps this page for the War Room
    } on GoogleSignInException catch (e) {
      _note = e.code == GoogleSignInExceptionCode.canceled
          ? 'Sign-in cancelled.'
          : 'Google sign-in failed: ${e.description ?? e.code.name}';
    } catch (e) {
      _note = 'Sign-in failed: $e';
    }
    if (mounted) setState(() => _busy = false);
  }

  // Character art: Supercell Fan Kit renders (assets/login), used under Supercell's Fan Content Policy.
  static Widget _art(String name, double width) =>
      Image.asset('assets/login/$name.png', width: width, fit: BoxFit.contain, excludeFromSemantics: true);

  @override
  Widget build(BuildContext context) => Scaffold(
    body: LayoutBuilder(
      builder: (context, box) {
        final w = box.maxWidth, h = box.maxHeight;
        return Container(
          // Clash sky over a grass field
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              stops: [0, 0.5, 0.5, 1],
              colors: [Color(0xFF2E8FE0), Color(0xFF9BDCFF), Color(0xFF8CCB45), Color(0xFF3B7A10)],
            ),
          ),
          child: Stack(
            children: [
              Positioned(top: h * 0.13, right: -w * 0.08, child: _art('electro_dragon', w * 0.66)),
              Positioned(bottom: h * 0.30, left: -w * 0.06, child: _art('pekka', w * 0.52)),
              Positioned(bottom: h * 0.30, right: -w * 0.02, child: _art('grand_warden', w * 0.40)),
              SafeArea(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(20, 16, 20, 12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text('CLASHFORGE', style: _display(42, _gold)),
                      Text('WAR ROOM · 5 AI agents', style: _display(18)),
                      const Spacer(),
                      _Panel(
                        title: 'Welcome, Chief',
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            const Text(
                              'Sign in to keep your battle plans, village readings and linked accounts safe in your own account.',
                              style: TextStyle(color: Colors.white, height: 1.35),
                            ),
                            const SizedBox(height: 16),
                            _ChunkyButton(
                              label: _busy ? 'SIGNING IN…' : 'SIGN IN WITH GOOGLE',
                              icon: Icons.login,
                              top: _green,
                              bottom: _greenDark,
                              onTap: _busy ? null : _signIn,
                            ),
                            if (_note.isNotEmpty) ...[
                              const SizedBox(height: 12),
                              Text(
                                _note,
                                textAlign: TextAlign.center,
                                style: TextStyle(color: _gold, fontWeight: FontWeight.w600),
                              ),
                            ],
                          ],
                        ),
                      ),
                      const SizedBox(height: 8),
                      const Text(
                        'This material is unofficial and is not endorsed by Supercell. For more information see '
                        "Supercell's Fan Content Policy: www.supercell.com/fan-content-policy.",
                        textAlign: TextAlign.center,
                        style: TextStyle(color: Colors.white70, fontSize: 10.5, shadows: _outline),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        );
      },
    ),
  );
}

class SettingsPage extends StatefulWidget {
  const SettingsPage({super.key});

  @override
  State<SettingsPage> createState() => _SettingsPageState();
}

class _SettingsPageState extends State<SettingsPage> with WidgetsBindingObserver {
  final _url = TextEditingController(text: 'http://127.0.0.1:8000');
  final _thScroll = ScrollController();
  int _th = 12;
  String _style = 'hybrid';
  final Set<String> _picked = {'Barbarian King', 'Archer Queen', 'Grand Warden'};
  bool _overlayOk = false;
  bool _usageOk = false; // usage access: bubble only inside Clash of Clans
  bool _running = false;
  bool _marks = true; // draw the entry arrow + threat rings on enemy bases
  String _status = '';
  bool? _online; // null = checking
  String _backendNote = 'Checking…';
  final _tagCtl = TextEditingController();
  final _layoutName = TextEditingController();
  final _layoutUrl = TextEditingController();
  List<dynamic> _layouts = []; // [{name, url}] base layout links, newest first
  String _layoutNote = '';
  String? _tag;
  Map<String, dynamic>? _acc; // linked account, saved on the phone
  Map<String, dynamic>? _war;
  bool _linking = false;
  bool _viaInternet = false; // last War Room call went through the internet tunnel
  String _accNote = '';
  bool _reminders = false;
  int _tab = 0; // 0 village, 1 bases, 2 attacks, 3 bubble, 4 agents
  int? _baseTh; // Town Hall shown on the Bases tab (null = the account's)
  List<dynamic>? _bases; // downloaded layouts with the AI's pros/cons, all Town Halls
  String _basesNote = '';
  final Map<String, Future<Uint8List>> _pics = {}; // layout picture by path, fetched once
  List<dynamic>? _agents;
  String _agentsNote = '';
  Map<String, dynamic> _accounts = {}; // every linked account: tag -> account
  bool _adding = false; // showing the "add another account" form
  Map<String, dynamic>? _hud; // builders + resources the bubble read from the village screen
  int _hudAt = 0;
  List<dynamic>? _plans;
  List<dynamic>? _reviews;
  String _historyNote = '';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _load();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _url.dispose();
    _thScroll.dispose();
    _tagCtl.dispose();
    _layoutName.dispose();
    _layoutUrl.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) _load(); // back from the overlay-permission screen
  }

  Future<void> _load() async {
    final s = Map<String, dynamic>.from(await _channel.invokeMethod('load') as Map);
    final ok = await _channel.invokeMethod<bool>('canDrawOverlays') ?? false;
    final usage = await _channel.invokeMethod<bool>('hasUsageAccess') ?? false;
    if (!mounted) return;
    setState(() {
      _url.text = s['baseUrl'] as String;
      _th = s['th'] as int;
      _style = s['playstyle'] as String;
      _picked
        ..clear()
        ..addAll(List<String>.from(s['heroes'] as List));
      _running = s['running'] as bool;
      _marks = s['marks'] as bool? ?? true;
      _overlayOk = ok;
      _usageOk = usage;
      _tag = s['tag'] as String?;
      _reminders = s['reminders'] as bool? ?? false;
      final saved = s['account'] as String?;
      _acc = saved == null ? null : jsonDecode(saved) as Map<String, dynamic>;
      _accounts = jsonDecode(s['accounts'] as String? ?? '{}') as Map<String, dynamic>;
      if (_acc != null) {
        _accounts.putIfAbsent(_acc!['tag'] as String, () => _acc); // linked before multi-account support
        _applyTownHallTrim(_acc!['town_hall'] as int);
      }
      final hud = s['hud'] as String?;
      _hud = hud == null ? null : jsonDecode(hud) as Map<String, dynamic>;
      _hudAt = s['hudAt'] as int? ?? 0;
      _layouts = jsonDecode(s['layouts'] as String? ?? '[]') as List<dynamic>;
    });
    _scrollToTownHall();
    await _checkBackend();
    if (_online != true) return;
    _channel.invokeMethod('refreshWidget'); // home-screen widget: latest village reading and war
    final switched = await _syncAccounts();
    if (!switched && _tag != null) _refreshAccount(_tag!);
  }

  /// Adds accounts linked on the website (the backend keeps one shared list). True if it chose the current account.
  Future<bool> _syncAccounts() async {
    try {
      final add = {
        for (final a in (await _getList('/api/v1/player')).cast<Map<String, dynamic>>())
          if (!_accounts.containsKey(a['tag'])) a['tag'] as String: a
      };
      if (add.isEmpty || !mounted) return false;
      await _channel.invokeMethod('mergeAccounts', {'accounts': jsonEncode(add)});
      setState(() => _accounts.addAll(add));
      if (_acc != null) return false;
      await _switchAccount(add.keys.first); // nothing linked on the phone yet: use the website's newest
      return true;
    } catch (_) {
      return false; // older backend or offline: the phone's own list still works
    }
  }

  void _scrollToTownHall() => WidgetsBinding.instance.addPostFrameCallback((_) {
        if (_thScroll.hasClients) _thScroll.jumpTo(((_th - 3) * 56.0).clamp(0, _thScroll.position.maxScrollExtent));
      });

  /// One War Room call through the phone's link: USB when plugged in, else the internet tunnel with its key.
  /// Returns the decoded body; throws the backend's own error message.
  Future<dynamic> _call(String method, String path) async {
    final Map r;
    try {
      r = await _channel.invokeMethod('http', {'method': method, 'path': path}).timeout(const Duration(seconds: 60)) as Map;
    } on PlatformException catch (e) {
      throw Exception(e.message ?? 'War Room not reachable');
    }
    _viaInternet = r['internet'] == true;
    final text = r['body'] as String;
    final body = text.isEmpty ? null : jsonDecode(text);
    final code = r['code'] as int;
    if (code < 200 || code > 299) throw Exception((body is Map ? body['message'] ?? body['detail'] : null) ?? 'HTTP $code');
    return body;
  }

  /// GET from the War Room backend; throws the backend's own error message.
  Future<Map<String, dynamic>> _get(String path) async => (await _call('GET', path)) as Map<String, dynamic>;

  /// Fetch the account, save it on the phone, and fill Town Hall + heroes from it.
  Future<void> _refreshAccount(String tag) async {
    setState(() {
      _linking = true;
      _accNote = '';
    });
    try {
      final path = '/api/v1/player/${Uri.encodeComponent(tag)}';
      final acc = await _get(path);
      Map<String, dynamic>? war;
      try {
        war = await _get('$path/war');
      } catch (_) {} // war info is a bonus; the profile still counts
      await _channel.invokeMethod('saveAccount', {'tag': acc['tag'], 'account': jsonEncode(acc)});
      final owned = [for (final h in (acc['groups']['heroes']['items'] as List)) h['name'] as String];
      if (!mounted) return;
      setState(() {
        if (_tag != acc['tag']) _hud = null; // that village reading was another account's
        _tag = acc['tag'] as String;
        _acc = acc;
        _accounts[_tag!] = acc;
        _adding = false;
        _war = war;
        _applyTownHallTrim(acc['town_hall'] as int);
        _th = (acc['town_hall'] as int).clamp(1, 17);
        _picked
          ..clear()
          ..addAll(_heroes.where(owned.contains));
      });
      _scrollToTownHall();
      await _channel.invokeMethod('saveSettings', _settings());
    } catch (e) {
      if (mounted) setState(() => _accNote = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _linking = false);
    }
  }

  Future<void> _unlink() async {
    final gone = _tag;
    if (gone != null) {
      try { // unlink on the website too
        await _call('DELETE', '/api/v1/player/${Uri.encodeComponent(gone)}');
      } catch (_) {
        // backend offline: the phone still unlinks
      }
    }
    await _channel.invokeMethod('unlink'); // the next linked account (if any) becomes current
    setState(() {
      _accounts.remove(_tag);
      _tag = null;
      _acc = null;
      _war = null;
      _hud = null;
      _gold = const Color(0xFFF7C548);
      _goldDeep = const Color(0xFFB8860B);
    });
    await _load();
  }

  /// Switch to another linked account: saved copy at once, fresh data from the API after.
  Future<void> _switchAccount(String tag) async {
    final acc = _accounts[tag] as Map<String, dynamic>;
    await _channel.invokeMethod('saveAccount', {'tag': tag, 'account': jsonEncode(acc)});
    setState(() {
      _tag = tag;
      _acc = acc;
      _war = null;
      _hud = null;
      _adding = false;
      _applyTownHallTrim(acc['town_hall'] as int);
      _th = (acc['town_hall'] as int).clamp(1, 17);
      final owned = [for (final h in (acc['groups']['heroes']['items'] as List)) h['name'] as String];
      _picked
        ..clear()
        ..addAll(_heroes.where(owned.contains));
    });
    _scrollToTownHall();
    await _channel.invokeMethod('saveSettings', _settings()); // the bubble plans for this account's TH and heroes
    if (_online == true) await _refreshAccount(tag);
  }

  Future<List<dynamic>> _getList(String path) async => (await _call('GET', path)) as List<dynamic>;

  Future<void> _loadHistory() async {
    setState(() => _historyNote = 'Loading…');
    try {
      final reviews = await _getList('/api/v1/battle/reviews?limit=20');
      final plans = await _getList('/api/v1/battle/history?limit=20');
      if (!mounted) return;
      setState(() {
        _reviews = reviews;
        _plans = plans;
        _historyNote = '';
      });
    } catch (e) {
      if (mounted) setState(() => _historyNote = 'Could not load: ${e.toString().replaceFirst('Exception: ', '')}');
    }
  }

  Future<void> _enableReminders() async {
    await _channel.invokeMethod('enableReminders');
    setState(() => _reminders = true);
    await _sendRemindersNow();
  }

  Future<void> _sendRemindersNow() async {
    setState(() => _status = 'Checking clan war and tasks…');
    final posted = await _channel.invokeMethod<List<Object?>>('checkNow') ?? [];
    if (mounted) setState(() => _status = 'Reminders: ${posted.join(' · ')}');
  }

  Map<String, Object> _settings() =>
      {'baseUrl': _url.text.trim(), 'th': _th, 'playstyle': _style, 'heroes': _heroes.where(_picked.contains).toList(), 'marks': _marks};

  Future<void> _checkBackend() async {
    setState(() {
      _online = null;
      _backendNote = 'Checking…';
    });
    bool ok = false;
    String note;
    await _channel.invokeMethod('saveSettings', _settings()); // the link reads the USB address from the settings
    try {
      final body = await _get('/health');
      ok = body['ai_provider_ready'] == true;
      final via = _viaInternet ? 'via internet' : 'via USB';
      note = ok ? 'Online $via · 5 agents ready' : 'Backend up $via, AI not ready';
    } catch (_) {
      note = 'Offline · start.bat on the laptop, then USB or internet';
    }
    if (!mounted) return;
    setState(() {
      _online = ok;
      _backendNote = note;
    });
  }

  Future<void> _start() async {
    final ok = await _channel.invokeMethod<bool>('start', _settings()) ?? false;
    setState(() {
      _running = ok || _running;
      _status = ok ? 'Bubble is on. Open Clash of Clans, scout the base, tap the ⚔ bubble.' : 'Screen capture was not allowed.';
    });
  }

  Future<void> _stop() async {
    await _channel.invokeMethod('stop');
    setState(() {
      _running = false;
      _status = 'Bubble stopped.';
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: _ink,
      body: DecoratedBox(
        decoration: const BoxDecoration(
          gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0xFF3B2614), _ink]),
        ),
        child: SafeArea(
          child: ListView(
            key: PageStorageKey(_tab),
            padding: const EdgeInsets.fromLTRB(14, 8, 14, 24),
            children: [
              _header(),
              const SizedBox(height: 10),
              _BackendBar(online: _online, note: _backendNote, onRetry: _checkBackend),
              for (final panel in switch (_tab) {
                1 => _basesPanels(),
                4 => [_Panel(title: 'The 5 agents', child: _agentsPanel())],
                2 => [
                    _Panel(title: 'Attack history', child: _history()),
                    if (_acc != null) _Panel(title: 'Clan war attacks', child: _warAttacks()),
                  ],
                3 => [
                    _Panel(title: _acc == null ? 'Town Hall $_th' : 'Town Hall $_th · from your account', child: _townHallPicker()),
                    _Panel(title: 'Attack style', child: _stylePicker()),
                    _Panel(title: 'Attack marks', child: _marksSwitch()),
                    _Panel(title: 'Heroes ready', child: _heroPicker()),
                    _Panel(title: 'Battle station', child: _station()),
                    _Panel(title: 'How to use', child: _howTo()),
                  ],
                _ => [
                    _Panel(title: _acc == null || _adding ? 'Link your account' : 'My account', child: _account()),
                    _Panel(title: 'My saved layout links', child: _layoutsPanel()),
                    if (_acc != null) ...[
                      _Panel(title: 'Builders & resources', child: _villageHud()),
                      _Panel(title: 'Town Hall ${_acc!['town_hall']} progress', child: _progress()),
                      _Panel(title: 'Main upgrades', child: _upgrades()),
                      _Panel(title: 'Clan war & reminders', child: _warAndTasks()),
                    ],
                  ],
              }) ...[const SizedBox(height: 14), panel],
            ],
          ),
        ),
      ),
      bottomNavigationBar: NavigationBarTheme(
        data: NavigationBarThemeData(
          backgroundColor: _woodDark,
          indicatorColor: _goldDeep,
          labelTextStyle: WidgetStatePropertyAll(_display(13)),
          iconTheme: const WidgetStatePropertyAll(IconThemeData(color: Colors.white)),
        ),
        child: NavigationBar(
          selectedIndex: _tab,
          onDestinationSelected: (i) {
            setState(() => _tab = i);
            if (i == 1 && _bases == null) _loadBases();
            if (i == 2 && _plans == null) _loadHistory();
            if (i == 4) _loadAgents(); // fresh times after every tap
          },
          destinations: const [
            NavigationDestination(icon: Icon(Icons.home), label: 'Village'),
            NavigationDestination(icon: Icon(Icons.grid_view), label: 'Bases'),
            NavigationDestination(icon: Icon(Icons.history), label: 'Attacks'),
            NavigationDestination(icon: Icon(Icons.bolt), label: 'Bubble'),
            NavigationDestination(icon: Icon(Icons.groups), label: 'Agents'),
          ],
        ),
      ),
    );
  }

  /// Builders and resources: the official API does not give them, so the bubble reads them from the village screen.
  Widget _villageHud() {
    final h = _hud;
    if (h == null) {
      return const Text(
          'Open your village in Clash of Clans and tap the ⚔ bubble: it reads your free builders and resources '
          'from the screen (the official API does not share them).',
          style: TextStyle(color: Colors.white70, height: 1.3));
    }
    final mins = (DateTime.now().millisecondsSinceEpoch - _hudAt) ~/ 60000;
    final ago = mins < 1 ? 'just now' : mins < 60 ? '$mins min ago' : '${mins ~/ 60} h ago';
    String n(Object? v) => (v as int).toString().replaceAllMapped(RegExp(r'\B(?=(\d{3})+(?!\d))'), (_) => ',');
    final free = h['builders_free'] as int;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Row(children: [
        Icon(Icons.construction, color: free > 0 ? _green : _gold, size: 30),
        const SizedBox(width: 10),
        Expanded(
          child: Text(free > 0 ? '$free of ${h['builders_total']} builders free' : 'All ${h['builders_total']} builders busy',
              style: _display(20, free > 0 ? _green : Colors.white)),
        ),
      ]),
      const SizedBox(height: 10),
      Row(children: [
        _resource(Icons.circle, 'Gold', n(h['gold']), const Color(0xFFF7C548)),
        const SizedBox(width: 8),
        _resource(Icons.water_drop, 'Elixir', n(h['elixir']), const Color(0xFFE85CE8)),
      ]),
      const SizedBox(height: 8),
      Row(children: [
        _resource(Icons.water_drop, 'Dark elixir', n(h['dark_elixir']), const Color(0xFF9A8CFF)),
        const SizedBox(width: 8),
        _resource(Icons.diamond, 'Gems', n(h['gems']), const Color(0xFF6DDE5A)),
      ]),
      const SizedBox(height: 6),
      Text('Read from your village screen $ago. Tap the bubble on your village to update.',
          style: const TextStyle(color: Colors.white38, fontSize: 12)),
    ]);
  }

  Widget _marksSwitch() => SwitchListTile(
        contentPadding: EdgeInsets.zero,
        value: _marks,
        activeThumbColor: _green,
        title: const Text('Mark the base', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
        subtitle: const Text('Green START HERE arrow on the weakest side, red rings on the defenses to kill or spell first. '
            'Shown ~1 s after you tap ⚔, cleared on the next tap.',
            style: TextStyle(color: Colors.white60, height: 1.3)),
        onChanged: (v) async {
          setState(() => _marks = v);
          await _channel.invokeMethod('saveSettings', _settings()); // the bubble reads it on the next tap
        },
      );

  Widget _history() {
    if (_plans == null) {
      return Text(_historyNote.isEmpty ? 'Loading…' : _historyNote, style: const TextStyle(color: Colors.white70));
    }
    final reviews = _reviews ?? [];
    final plans = _plans!;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Row(children: [
        Expanded(
          child: Text('${reviews.length} reviewed attacks · ${plans.length} plans',
              style: const TextStyle(color: Colors.white70)),
        ),
        IconButton(onPressed: _loadHistory, icon: const Icon(Icons.refresh, color: Colors.white70), tooltip: 'Refresh'),
      ]),
      if (_historyNote.isNotEmpty) Text(_historyNote, style: const TextStyle(color: _red)),
      if (reviews.isEmpty)
        const Padding(
          padding: EdgeInsets.only(bottom: 8),
          child: Text('After an attack, tap the ⚔ bubble on the result screen: the Critic reviews it here.',
              style: TextStyle(color: Colors.white54)),
        ),
      for (final r in reviews) _reviewTile(r as Map<String, dynamic>),
      if (plans.isNotEmpty) ...[
        const SizedBox(height: 8),
        Text('PLANS', style: _display(15, _gold)),
      ],
      for (final p in plans)
        ListTile(
          dense: true,
          contentPadding: EdgeInsets.zero,
          leading: Icon(Icons.map, color: _gold),
          title: Text('${p['strategy_name']}', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
          subtitle: Text(
              '${p['estimated_town_hall'] == null ? 'Enemy base' : 'Enemy TH${p['estimated_town_hall']}'} · '
              '${p['confidence_level']} confidence · ${_when(p['created_at'] as String)}',
              style: const TextStyle(color: Colors.white54)),
        ),
    ]);
  }

  Widget _reviewTile(Map<String, dynamic> r) {
    final stars = r['stars'] as int;
    Widget list(String title, List items, Color color) => items.isEmpty
        ? const SizedBox.shrink()
        : Padding(
            padding: const EdgeInsets.only(top: 6),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: _display(14, color)),
              for (final i in items) Text('• $i', style: const TextStyle(color: Colors.white, height: 1.3)),
            ]),
          );
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(color: Colors.black26, borderRadius: BorderRadius.circular(10), border: Border.all(color: _goldDeep)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Text('★' * stars + '☆' * (3 - stars), style: TextStyle(color: _gold, fontSize: 20)),
          const SizedBox(width: 8),
          Text('${r['destruction_pct']}%', style: _display(18)),
          const Spacer(),
          Text(_when(r['created_at'] as String), style: const TextStyle(color: Colors.white38, fontSize: 12)),
        ]),
        if (r['plan_name'] != null) Text('Plan: ${r['plan_name']}', style: const TextStyle(color: Colors.white60)),
        list('GOOD', r['good_points'] as List, _green),
        list('MISTAKES', r['mistakes'] as List, _red),
        list('NEXT TIME', r['next_time'] as List, _gold),
      ]),
    );
  }

  Widget _warAttacks() {
    final attacks = (_war?['my_attacks'] as List?) ?? [];
    if (attacks.isEmpty) {
      return Text(_war == null || _war!['state'] == 'noClan' ? 'Join a clan: your war attacks show here.' : 'No war attacks yet in this war.',
          style: const TextStyle(color: Colors.white70));
    }
    return Column(children: [
      for (final a in attacks)
        ListTile(
          dense: true,
          contentPadding: EdgeInsets.zero,
          leading: Text('★' * (a['stars'] as int) + '☆' * (3 - (a['stars'] as int)), style: TextStyle(color: _gold, fontSize: 18)),
          title: Text('${a['destruction']}% on ${a['defender']}', style: const TextStyle(color: Colors.white)),
          subtitle: a['defender_th'] == null ? null : Text('TH${a['defender_th']}', style: const TextStyle(color: Colors.white54)),
        ),
    ]);
  }

  String _when(String iso) {
    final t = DateTime.tryParse(iso)?.toLocal();
    if (t == null) return '';
    final d = DateTime.now().difference(t);
    if (d.inMinutes < 60) return '${d.inMinutes} min ago';
    if (d.inHours < 24) return '${d.inHours} h ago';
    return '${t.day}/${t.month}';
  }

  Widget _account() {
    final a = _acc;
    if (a == null || _adding) {
      return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        const Text('Any Clash of Clans account works: the player tag is under the name in the in-game profile '
            '(starts with #). Link as many accounts as you like and switch between them.',
            style: TextStyle(color: Colors.white70)),
        if (_adding) Align(alignment: Alignment.centerRight, child: TextButton(onPressed: () => setState(() => _adding = false), child: const Text('Cancel'))),
        TextField(
          controller: _tagCtl,
          textCapitalization: TextCapitalization.characters,
          decoration: const InputDecoration(labelText: 'Player tag', hintText: '#2PP8QVLY'),
          onSubmitted: (v) => _refreshAccount(v.trim()),
        ),
        const SizedBox(height: 10),
        _ChunkyButton(
          label: _linking ? 'LINKING…' : 'LINK ACCOUNT',
          icon: Icons.link,
          top: _green,
          bottom: _greenDark,
          onTap: _linking ? null : () => _refreshAccount(_tagCtl.text.trim()),
        ),
        if (_accNote.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 8), child: Text(_accNote, style: const TextStyle(color: _red))),
      ]);
    }
    final clan = a['clan'] == null ? 'No clan' : '${a['role']} · ${a['clan']}';
    final heroes = a['groups']['heroes']['items'] as List;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Wrap(spacing: 8, runSpacing: 6, children: [
        for (final e in _accounts.entries)
          ChoiceChip(
            label: Text('${e.value['name']} · TH${e.value['town_hall']}'),
            selected: e.key == _tag,
            selectedColor: _goldDeep,
            onSelected: e.key == _tag || _linking ? null : (_) => _switchAccount(e.key),
          ),
        ActionChip(
          avatar: const Icon(Icons.add, size: 18),
          label: const Text('Add account'),
          onPressed: () => setState(() {
            _adding = true;
            _tagCtl.clear();
            _accNote = '';
          }),
        ),
      ]),
      const SizedBox(height: 12),
      Row(children: [
        Container(
          width: 64,
          height: 64,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(14),
            gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [_gold, _goldDeep]),
            border: Border.all(color: _ink, width: 3),
          ),
          alignment: Alignment.center,
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Text('TH', style: _display(13)),
            Text('${a['town_hall']}', style: _display(26)),
          ]),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('${a['name']}', style: _display(24)),
            Text('${a['tag']}', style: const TextStyle(color: Colors.white60)),
            Text(clan, style: TextStyle(color: _gold, fontWeight: FontWeight.w600)),
          ]),
        ),
        IconButton(
          tooltip: 'Refresh account',
          onPressed: _linking ? null : () => _refreshAccount(_tag!),
          icon: _linking
              ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))
              : const Icon(Icons.refresh, color: Colors.white70),
        ),
      ]),
      const SizedBox(height: 12),
      Wrap(spacing: 8, runSpacing: 8, children: [
        _stat(Icons.star, 'XP ${a['exp_level']}'),
        _stat(Icons.emoji_events, a['trophies'] == 0 ? 'Best ${a['best_trophies']} trophies' : '${a['trophies']} · best ${a['best_trophies']}'),
        _stat(Icons.military_tech, '${a['war_stars']} war stars'),
        if (a['league'] != null) _stat(Icons.shield, '${a['league']}'),
      ]),
      if (heroes.isNotEmpty) ...[
        const SizedBox(height: 12),
        Wrap(spacing: 8, runSpacing: 8, children: [
          for (final h in heroes) _stat(Icons.person, '${h['name']} ${h['level']}/${h['max']}'),
        ]),
      ],
      if (_accNote.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 8), child: Text(_accNote, style: const TextStyle(color: _red))),
      Align(alignment: Alignment.centerRight, child: TextButton(onPressed: _unlink, child: const Text('Unlink'))),
    ]);
  }

  Future<void> _addLayout() async {
    final url = _layoutUrl.text.trim();
    if (!isLayoutLink(url)) {
      setState(() => _layoutNote = 'Not a layout link. Copy it in the game (Layout editor → Share) or from a base site: '
          'it starts with https://link.clashofclans.com/ and has action=OpenLayout.');
      return;
    }
    final th = layoutTownHall(url);
    final name = _layoutName.text.trim().isEmpty ? 'Base ${th == null ? '' : 'TH$th '}#${_layouts.length + 1}' : _layoutName.text.trim();
    setState(() {
      _layouts.insert(0, {'name': name, 'url': url});
      _layoutName.clear();
      _layoutUrl.clear();
      _layoutNote = '';
    });
    await _channel.invokeMethod('saveLayouts', {'layouts': jsonEncode(_layouts)});
  }

  Future<void> _removeLayout(int i) async {
    setState(() => _layouts.removeAt(i));
    await _channel.invokeMethod('saveLayouts', {'layouts': jsonEncode(_layouts)});
  }

  Widget _layoutsPanel() {
    final myTh = _acc?['town_hall'] as int?;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      const Text('Save base layout links. Tap one: Clash of Clans opens it and asks to copy the layout into a slot.',
          style: TextStyle(color: Colors.white70, height: 1.3)),
      for (final (i, l) in _layouts.indexed)
        Builder(builder: (_) {
          final url = l['url'] as String;
          final th = layoutTownHall(url);
          final tooHigh = th != null && myTh != null && th > myTh;
          return ListTile(
            contentPadding: EdgeInsets.zero,
            leading: CircleAvatar(
              backgroundColor: tooHigh ? _red : _goldDeep,
              child: Text(th == null ? '?' : '$th', style: _display(15, Colors.white)),
            ),
            title: Text(l['name'] as String, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
            subtitle: Text(tooHigh ? 'TH$th layout: your Town Hall $myTh cannot use it' : 'Tap to open in Clash of Clans',
                style: TextStyle(color: tooHigh ? _red : Colors.white54)),
            onTap: () async {
              final ok = await _channel.invokeMethod<bool>('openLink', {'url': url}) ?? false;
              if (!ok && mounted) setState(() => _layoutNote = 'Could not open the link: is Clash of Clans installed?');
            },
            trailing: IconButton(
                icon: const Icon(Icons.delete_outline, color: Colors.white54), tooltip: 'Remove', onPressed: () => _removeLayout(i)),
          );
        }),
      const SizedBox(height: 6),
      TextField(
        controller: _layoutName,
        style: const TextStyle(color: Colors.white),
        decoration: const InputDecoration(labelText: 'Name (optional), e.g. War base anti-3', labelStyle: TextStyle(color: Colors.white54)),
      ),
      TextField(
        controller: _layoutUrl,
        style: const TextStyle(color: Colors.white),
        decoration: const InputDecoration(labelText: 'Layout link', labelStyle: TextStyle(color: Colors.white54)),
        onSubmitted: (_) => _addLayout(),
      ),
      if (_layoutNote.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 6), child: Text(_layoutNote, style: const TextStyle(color: _red))),
      const SizedBox(height: 10),
      _ChunkyButton(label: 'ADD LAYOUT', icon: Icons.add_link, top: _green, bottom: _greenDark, onTap: _addLayout),
    ]);
  }

  Future<void> _loadBases() async {
    setState(() => _basesNote = 'Loading bases…');
    try {
      final all = await _getList('/api/v1/layouts');
      if (mounted) setState(() => (_bases = all, _basesNote = ''));
    } catch (e) {
      if (mounted) setState(() => _basesNote = 'Could not load: ${e.toString().replaceFirst('Exception: ', '')}');
    }
  }

  Future<void> _loadAgents() async {
    setState(() => _agentsNote = 'Loading…');
    try {
      final a = await _getList('/api/v1/ai/agents');
      if (mounted) setState(() => (_agents = a, _agentsNote = ''));
    } catch (e) {
      if (mounted) setState(() => _agentsNote = 'Could not load: ${e.toString().replaceFirst('Exception: ', '')}');
    }
  }

  Future<Uint8List> _pic(String image) => _pics.putIfAbsent(image, () async {
        final b = await _channel.invokeMethod<Uint8List>('httpBytes', {'path': '/api/v1/layouts/image/$image'});
        return b!;
      }).catchError((Object e) {
        _pics.remove(image); // retry on the next build
        throw e;
      });

  /// Bases tab: TH5-19 chips, then each downloaded layout with picture, AI rating, Copy and Save.
  List<Widget> _basesPanels() {
    final all = _bases;
    if (all == null) {
      return [_Panel(title: 'Base layouts', child: _basesNote.isEmpty ? const SizedBox() : _note(_basesNote, onRetry: _loadBases))];
    }
    final ths = {for (final b in all) b['town_hall'] as int}.toList()..sort((a, b) => b - a); // high THs first: on screen
    final th = _baseTh ?? ((_acc?['town_hall'] as int?) ?? 12).clamp(ths.last, ths.first);
    final shown = [for (final b in all) if (b['town_hall'] == th) b as Map<String, dynamic>];
    return [
      _Panel(
        title: 'Town Hall $th bases',
        child: SizedBox(
          height: 48,
          child: ListView(scrollDirection: Axis.horizontal, children: [
            for (final t in ths)
              Padding(
                padding: const EdgeInsets.only(right: 8),
                child: _Toggle(on: t == th, onTap: () => setState(() => _baseTh = t), child: Text('TH$t', style: _display(17))),
              ),
          ]),
        ),
      ),
      for (final b in shown) _Panel(title: '${b['type']} base', child: _baseCard(b)),
      const Padding(
        padding: EdgeInsets.only(top: 10),
        child: Text('Layouts and pictures: clashofclans-layouts.com and the players who built them. '
            'Ratings: the Scout\'s detector, TH9-17 only. This material is unofficial and is not endorsed by '
            'Supercell. For more information see Supercell\'s Fan Content Policy: www.supercell.com/fan-content-policy.',
            style: TextStyle(color: Colors.white38, fontSize: 12)),
      ),
    ];
  }

  Widget _baseCard(Map<String, dynamic> b) {
    final a = (b['analysis'] as Map?)?.cast<String, dynamic>() ?? const {'rated': false};
    final rated = a['rated'] == true;
    final score = (a['score'] as int?) ?? 0;
    final image = b['image'] as String;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Row(children: [
        Expanded(child: Text(b['title'] as String, style: const TextStyle(color: Colors.white70))),
        if (b['best'] == true)
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              gradient: const LinearGradient(colors: [Color(0xFFFFE27A), Color(0xFFD99A0B)]),
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: _ink, width: 2),
            ),
            child: Text('★ BEST TH${b['town_hall']}', style: _display(14)),
          ),
      ]),
      const SizedBox(height: 8),
      GestureDetector(
        onTap: () => _showPicture(image),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(10),
          child: AspectRatio(
            aspectRatio: 16 / 10,
            child: FutureBuilder<Uint8List>(
              future: _pic(image),
              builder: (_, s) => s.hasData
                  ? Image.memory(s.data!, fit: BoxFit.cover, gaplessPlayback: true)
                  : Container(
                      color: Colors.black38,
                      alignment: Alignment.center,
                      child: s.hasError
                          ? const Text('Picture not loaded: War Room offline', style: TextStyle(color: Colors.white54))
                          : const CircularProgressIndicator()),
            ),
          ),
        ),
      ),
      const SizedBox(height: 10),
      if (rated) ...[
        Row(children: [
          Text('AI score', style: _display(16, Colors.white70)),
          const SizedBox(width: 10),
          Expanded(
            child: ClipRRect(
              borderRadius: BorderRadius.circular(6),
              child: LinearProgressIndicator(
                value: score / 100,
                minHeight: 12,
                backgroundColor: Colors.black45,
                color: score >= 75 ? _green : (score >= 55 ? _gold : _red),
              ),
            ),
          ),
          const SizedBox(width: 10),
          Text('$score', style: _display(20, score >= 75 ? _green : (score >= 55 ? _gold : _red))),
        ]),
        const SizedBox(height: 8),
        for (final p in (a['pros'] as List)) _point(true, p as String),
        for (final c in (a['cons'] as List)) _point(false, c as String),
      ] else
        Text(a['note'] as String? ?? 'Not rated.', style: const TextStyle(color: Colors.white54)),
      const SizedBox(height: 12),
      Row(children: [
        Expanded(
          child: _ChunkyButton(
              label: 'COPY BASE',
              icon: Icons.content_copy,
              top: _green,
              bottom: _greenDark,
              onTap: () async {
                final ok = await _channel.invokeMethod<bool>('openLink', {'url': b['copy_link']}) ?? false;
                if (!ok && mounted) _toast('Could not open Clash of Clans');
              }),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: _ChunkyButton(
              label: 'SAVE',
              icon: Icons.download,
              top: const Color(0xFF4FA3F7),
              bottom: const Color(0xFF1D5FA8),
              onTap: () async {
                try {
                  final bytes = await _pic(image);
                  final ok = await _channel.invokeMethod<bool>('saveImage', {'name': '${b['id']}.jpg', 'bytes': bytes}) ?? false;
                  _toast(ok ? 'Saved to Pictures/ClashForge' : 'Could not save (needs Android 10+)');
                } catch (_) {
                  _toast('Picture not loaded: War Room offline');
                }
              }),
        ),
      ]),
    ]);
  }

  Widget _point(bool pro, String text) => Padding(
        padding: const EdgeInsets.only(bottom: 4),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Icon(pro ? Icons.add_circle : Icons.remove_circle, size: 18, color: pro ? _green : _red),
          const SizedBox(width: 6),
          Expanded(child: Text(text, style: const TextStyle(color: Colors.white, height: 1.25))),
        ]),
      );

  void _toast(String text) {
    if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
  }

  void _showPicture(String image) => showDialog<void>(
        context: context,
        builder: (_) => Dialog(
          backgroundColor: Colors.black,
          insetPadding: const EdgeInsets.all(8),
          child: FutureBuilder<Uint8List>(
            future: _pic(image),
            builder: (_, s) => s.hasData
                ? InteractiveViewer(maxScale: 5, child: Image.memory(s.data!))
                : const SizedBox(height: 200, child: Center(child: CircularProgressIndicator())),
          ),
        ),
      );

  Widget _note(String text, {VoidCallback? onRetry}) => Row(children: [
        Expanded(child: Text(text, style: const TextStyle(color: Colors.white70))),
        if (onRetry != null && !text.startsWith('Loading'))
          IconButton(icon: const Icon(Icons.refresh, color: Colors.white54), tooltip: 'Retry', onPressed: onRetry),
      ]);

  /// Agents tab: the 5 agents, what each does, and how long it took (last run and average of the last 20).
  Widget _agentsPanel() {
    final list = _agents;
    if (list == null) return _note(_agentsNote, onRetry: _loadAgents);
    const icons = {
      'scout': Icons.visibility,
      'battle_tactician': Icons.route,
      'critic': Icons.gavel,
      'economy': Icons.savings,
      'war_scheduler': Icons.event,
    };
    final slowest = list.fold<double>(1, (m, a) => ((a['avg_s'] as num?)?.toDouble() ?? 0) > m ? (a['avg_s'] as num).toDouble() : m);
    double avg(String id) => (list.firstWhere((a) => a['id'] == id, orElse: () => {})['avg_s'] as num?)?.toDouble() ?? 0;
    final plan = avg('scout') + avg('battle_tactician') + avg('critic');
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Text(
          plan > 0
              ? 'One attack plan takes ${plan.toStringAsFixed(1)} s on average (Scout + Tactician + Critic). '
                  'The Chief Reviewer then checks the plan in code, in well under a second.'
              : 'No runs yet: tap the ⚔ bubble on a base, or plan your village, and the times show up here.',
          style: const TextStyle(color: Colors.white70, height: 1.3)),
      const SizedBox(height: 8),
      for (final a in list)
        Container(
          margin: const EdgeInsets.only(top: 8),
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: Colors.black26,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: _goldDeep.withValues(alpha: 0.6)),
          ),
          child: Row(children: [
            CircleAvatar(
              radius: 22,
              backgroundColor: _goldDeep,
              child: Icon(icons[a['id']] ?? Icons.smart_toy, color: Colors.white, shadows: _outline),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(a['name'] as String, style: _display(19, _gold)),
                Text(a['job'] as String, style: const TextStyle(color: Colors.white70, height: 1.25)),
                const SizedBox(height: 6),
                if (a['runs'] == 0)
                  const Text('Not run yet', style: TextStyle(color: Colors.white38))
                else ...[
                  ClipRRect(
                    borderRadius: BorderRadius.circular(4),
                    child: LinearProgressIndicator(
                        value: (a['avg_s'] as num) / slowest, minHeight: 6, backgroundColor: Colors.black45, color: _gold),
                  ),
                  const SizedBox(height: 4),
                  Text('Last ${a['last_s']} s · average ${a['avg_s']} s · ${a['runs']} runs',
                      style: const TextStyle(color: Colors.white)),
                ],
              ]),
            ),
          ]),
        ),
    ]);
  }

  /// One resource tile: coloured symbol, big number, label.
  Widget _resource(IconData icon, String label, String value, Color color) => Expanded(
        child: Container(
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            gradient: LinearGradient(colors: [color.withValues(alpha: 0.22), Colors.black38]),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: color.withValues(alpha: 0.7), width: 1.5),
          ),
          child: Row(children: [
            CircleAvatar(radius: 16, backgroundColor: Colors.black45, child: Icon(icon, size: 20, color: color)),
            const SizedBox(width: 8),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                FittedBox(fit: BoxFit.scaleDown, child: Text(value, style: _display(19, Colors.white))),
                Text(label, style: TextStyle(color: color, fontSize: 12, fontWeight: FontWeight.w600)),
              ]),
            ),
          ]),
        ),
      );

  /// Main upgrades from the account: heroes (builder), lab, pet house, blacksmith, each with its level bar.
  Widget _upgrades() {
    final tasks = (_acc!['tasks'] as List).cast<String>();
    if (tasks.isEmpty) return const Text('Everything the API shows is maxed.', style: TextStyle(color: Colors.white70));
    const icons = {'Builder': Icons.construction, 'Laboratory': Icons.science, 'Pet House': Icons.pets, 'Blacksmith': Icons.hardware};
    return Column(children: [
      for (final t in tasks)
        Builder(builder: (_) {
          final m = RegExp(r'\((\d+)/(\d+)\)$').firstMatch(t);
          final pct = m == null ? 0.0 : int.parse(m[1]!) / int.parse(m[2]!);
          final kind = t.split(':').first;
          return Padding(
            padding: const EdgeInsets.symmetric(vertical: 5),
            child: Row(children: [
              Icon(icons[kind] ?? Icons.upgrade, color: _gold, size: 22),
              const SizedBox(width: 10),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(t, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 4),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(4),
                    child: LinearProgressIndicator(value: pct, minHeight: 6, color: _green, backgroundColor: Colors.white12),
                  ),
                ]),
              ),
            ]),
          );
        }),
      const SizedBox(height: 4),
      const Text('Buildings and walls are not in the official API, so they are not listed.',
          style: TextStyle(color: Colors.white38, fontSize: 12)),
    ]);
  }

  Widget _stat(IconData icon, String text, [Color? color]) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(color: Colors.black38, borderRadius: BorderRadius.circular(10), border: Border.all(color: _goldDeep)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(icon, size: 16, color: color ?? _gold),
          const SizedBox(width: 6),
          Text(text, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
        ]),
      );

  Widget _progress() {
    final p = _acc!['progress'] as Map<String, dynamic>;
    final groups = _acc!['groups'] as Map<String, dynamic>;
    const names = {'heroes': 'Heroes', 'pets': 'Pets', 'troops': 'Troops', 'spells': 'Spells', 'sieges': 'Sieges', 'equipment': 'Equipment'};
    return Column(children: [
      Row(children: [
        SizedBox(
          width: 92,
          height: 92,
          child: Stack(alignment: Alignment.center, children: [
            SizedBox.expand(
              child: CircularProgressIndicator(value: (p['pct'] as int) / 100, strokeWidth: 9, color: _gold, backgroundColor: Colors.black38),
            ),
            Text('${p['pct']}%', style: _display(24)),
          ]),
        ),
        const SizedBox(width: 16),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(p['pct'] == 100 ? 'Maxed!' : 'Not maxed', style: _display(20, p['pct'] == 100 ? _green : Colors.white)),
            Text('${p['level']} / ${p['max']} levels', style: const TextStyle(color: Colors.white70)),
            const Text('Compared with the highest level in the game', style: TextStyle(color: Colors.white38, fontSize: 12)),
          ]),
        ),
      ]),
      const SizedBox(height: 12),
      for (final e in names.entries)
        if ((groups[e.key]['max'] as int) > 0)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 5),
            child: Row(children: [
              SizedBox(width: 90, child: Text(e.value, style: _display(15))),
              Expanded(
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(6),
                  child: LinearProgressIndicator(
                      value: (groups[e.key]['pct'] as int) / 100, minHeight: 10, color: _gold, backgroundColor: Colors.black38),
                ),
              ),
              SizedBox(width: 48, child: Text('${groups[e.key]['pct']}%', textAlign: TextAlign.end, style: _display(15))),
            ]),
          ),
    ]);
  }

  String _warText() {
    final w = _war;
    if (w == null) return 'Clan war: unknown (refresh to check)';
    final hours = w['hours_left'] == null ? '' : ' · ${(w['hours_left'] as num).round()} h left';
    switch (w['state']) {
      case 'noClan':
        return 'Join a clan to get war reminders.';
      case 'private':
        return "Your clan's war log is private, so war reminders can't see the war.";
      case 'preparation':
        return 'Preparation day vs ${w['opponent']}$hours. Scout the bases with the ⚔ bubble.';
      case 'inWar':
        return w['in_war'] == true
            ? 'Battle day vs ${w['opponent']}: ${w['attacks_left']} attack(s) left$hours.'
            : 'Battle day vs ${w['opponent']} (you are not in the lineup).';
      case 'warEnded':
        return 'War vs ${w['opponent']} has ended.';
      default:
        return 'No clan war right now.';
    }
  }

  Widget _warAndTasks() {
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Row(children: [
        Icon(Icons.flag, color: _gold),
        const SizedBox(width: 8),
        Expanded(child: Text(_warText(), style: const TextStyle(color: Colors.white, height: 1.3))),
      ]),
      const SizedBox(height: 10),
      if (!_reminders)
        _ChunkyButton(label: 'TURN ON REMINDERS', icon: Icons.notifications_active, top: _green, bottom: _greenDark, onTap: _enableReminders)
      else ...[
        Text('Reminders on: every hour the phone checks clan war and builder tasks (laptop on, USB plugged in).',
            style: TextStyle(color: _gold)),
        const SizedBox(height: 8),
        OutlinedButton.icon(onPressed: _sendRemindersNow, icon: const Icon(Icons.send), label: const Text('Send reminders now')),
      ],
    ]);
  }

  Widget _header() => Row(children: [
        Container(
          width: 58,
          height: 58,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            gradient: RadialGradient(colors: [_gold, _goldDeep]),
            border: Border.all(color: _ink, width: 3),
            boxShadow: const [BoxShadow(color: Colors.black54, blurRadius: 6, offset: Offset(0, 3))],
          ),
          alignment: Alignment.center,
          child: const Text('⚔', style: TextStyle(fontSize: 28, color: _ink)),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('CLASHFORGE', style: _display(28, _gold)),
            Text('WAR ROOM · 5 AI agents', style: _display(15, Colors.white70)),
          ]),
        ),
        if (_firebaseOk && FirebaseAuth.instance.currentUser != null)
          IconButton(
            tooltip: 'Sign out (${FirebaseAuth.instance.currentUser!.email ?? 'Google'})',
            icon: const Icon(Icons.logout, color: Colors.white70),
            onPressed: () async {
              await GoogleSignIn.instance.signOut();
              await FirebaseAuth.instance.signOut(); // back to the login page
            },
          ),
      ]);

  Widget _townHallPicker() => SizedBox(
        height: 56,
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          itemCount: 17,
          separatorBuilder: (_, _) => const SizedBox(width: 8),
          controller: _thScroll,
          itemBuilder: (_, i) {
            final t = i + 1;
            final on = t == _th;
            return Semantics(
              button: true,
              selected: on,
              label: 'Town Hall $t',
              child: GestureDetector(
                onTap: () => setState(() => _th = t),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 150),
                  width: 48,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(12),
                    gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: on ? [_gold, _goldDeep] : const [Color(0xFF6B5038), _woodDark]),
                    border: Border.all(color: on ? Colors.white : _ink, width: on ? 2.5 : 2),
                  ),
                  alignment: Alignment.center,
                  child: Text('$t', style: _display(22, on ? Colors.white : Colors.white70)),
                ),
              ),
            );
          },
        ),
      );

  Widget _stylePicker() {
    const styles = [('ground', 'Ground', Icons.shield_outlined), ('air', 'Air', Icons.flight), ('hybrid', 'Hybrid', Icons.auto_awesome)];
    return Row(children: [
      for (final (value, label, icon) in styles)
        Expanded(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 4),
            child: _Toggle(
              on: _style == value,
              onTap: () => setState(() => _style = value),
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                Icon(icon, color: Colors.white, shadows: _outline),
                const SizedBox(height: 4),
                Text(label, style: _display(16)),
              ]),
            ),
          ),
        ),
    ]);
  }

  Widget _heroPicker() => Wrap(spacing: 8, runSpacing: 8, children: [
        for (final h in _heroes)
          _Toggle(
            on: _picked.contains(h),
            onTap: () => setState(() => _picked.contains(h) ? _picked.remove(h) : _picked.add(h)),
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              Icon(_picked.contains(h) ? Icons.check_circle : Icons.circle_outlined, size: 18, color: Colors.white),
              const SizedBox(width: 6),
              Text(h, style: _display(15)),
            ]),
          ),
      ]);

  Widget _station() => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: Icon(_overlayOk ? Icons.check_circle : Icons.layers, color: _overlayOk ? _green : _gold, size: 30),
          title: Text('Display over other apps', style: _display(16)),
          subtitle: Text(_overlayOk ? 'Allowed' : 'Tap to allow (needed for the bubble)',
              style: const TextStyle(color: Colors.white70)),
          onTap: _overlayOk ? null : () => _channel.invokeMethod('openOverlaySettings'),
        ),
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: Icon(_usageOk ? Icons.check_circle : Icons.sports_esports, color: _usageOk ? _green : _gold, size: 30),
          title: Text('Only inside Clash of Clans', style: _display(16)),
          subtitle: Text(
              _usageOk
                  ? 'On: the bubble hides when you leave the game'
                  : 'Tap, then allow Usage access for ClashForge (else the bubble shows everywhere)',
              style: const TextStyle(color: Colors.white70)),
          onTap: _usageOk ? null : () => _channel.invokeMethod('openUsageSettings'),
        ),
        const SizedBox(height: 6),
        _ChunkyButton(
          label: _running ? 'UPDATE SETTINGS' : 'START THE BUBBLE',
          icon: Icons.bolt,
          top: _green,
          bottom: _greenDark,
          onTap: _overlayOk ? _start : null,
        ),
        if (_running) ...[
          const SizedBox(height: 10),
          _ChunkyButton(label: 'STOP THE BUBBLE', icon: Icons.close, top: _red, bottom: _redDark, onTap: _stop),
        ],
        if (_status.isNotEmpty) ...[
          const SizedBox(height: 10),
          Text(_status, textAlign: TextAlign.center, style: TextStyle(color: _gold, fontWeight: FontWeight.w600)),
        ],
        Theme(
          data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
          child: ExpansionTile(
            key: const PageStorageKey("backend-address"), // own slot: it read the list's scroll offset as its state
            tilePadding: EdgeInsets.zero,
            title: const Text('Advanced: backend address', style: TextStyle(color: Colors.white70)),
            children: [
              TextField(
                controller: _url,
                onSubmitted: (_) => _checkBackend(),
                decoration: const InputDecoration(
                  helperText: 'Phone on USB: run "adb reverse tcp:8000 tcp:8000" on the laptop',
                  helperMaxLines: 2,
                ),
              ),
            ],
          ),
        ),
      ]);

  Widget _howTo() {
    const steps = [
      'Start the bubble and allow screen capture.',
      'Open Clash of Clans. The bubble shows only inside the game.',
      'Tap ⚔ on an enemy base (plan in ~10 s), your village (builders and resources) or an attack result (review).',
    ];
    return Column(children: [
      for (var i = 0; i < steps.length; i++)
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 4),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            CircleAvatar(radius: 12, backgroundColor: _gold, child: Text('${i + 1}', style: _display(13, _ink).copyWith(shadows: []))),
            const SizedBox(width: 10),
            Expanded(child: Text(steps[i], style: const TextStyle(color: Colors.white, height: 1.3))),
          ]),
        ),
    ]);
  }
}

/// Wooden card with a gold ribbon title.
/// Town Hall of a layout link: its id starts with "TH17:..." (null if the link does not say).
int? layoutTownHall(String url) {
  final id = Uri.tryParse(url)?.queryParameters['id'] ?? '';
  final m = RegExp(r'^TH(\d+)').firstMatch(id);
  return m == null ? null : int.parse(m[1]!);
}

/// A Clash of Clans layout link: `https://link.clashofclans.com/en?action=OpenLayout&id=TH17%3AHV%3A...`
bool isLayoutLink(String url) {
  final u = Uri.tryParse(url.trim());
  return u != null &&
      u.scheme == 'https' &&
      u.host == 'link.clashofclans.com' &&
      u.queryParameters['action'] == 'OpenLayout' &&
      (u.queryParameters['id'] ?? '').isNotEmpty;
}

class _Panel extends StatelessWidget {
  const _Panel({required this.title, required this.child});
  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) => Container(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(16),
          gradient: const LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [_wood, _woodDark]),
          border: Border.all(color: _ink, width: 3),
          boxShadow: const [BoxShadow(color: Colors.black54, blurRadius: 8, offset: Offset(0, 4))],
        ),
        child: Container(
          margin: const EdgeInsets.all(3),
          padding: const EdgeInsets.fromLTRB(12, 10, 12, 12),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: _goldDeep.withValues(alpha: 0.6)),
          ),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(title, style: _display(20, _gold)),
            const SizedBox(height: 10),
            child,
          ]),
        ),
      );
}

/// Selectable stone tile that turns gold when picked.
class _Toggle extends StatelessWidget {
  const _Toggle({required this.on, required this.onTap, required this.child});
  final bool on;
  final VoidCallback onTap;
  final Widget child;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        selected: on,
        child: GestureDetector(
          onTap: onTap,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 150),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(12),
              gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: on ? const [Color(0xFFE0A526), Color(0xFF9A6A08)] : const [Color(0xFF5C4430), Color(0xFF2E1F12)]),
              border: Border.all(color: on ? _gold : _ink, width: 2),
            ),
            child: child,
          ),
        ),
      );
}

/// Chunky 3D game button: darker lip under a bright face.
class _ChunkyButton extends StatelessWidget {
  const _ChunkyButton({required this.label, required this.icon, required this.top, required this.bottom, this.onTap});
  final String label;
  final IconData icon;
  final Color top, bottom;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final enabled = onTap != null;
    return Semantics(
      button: true,
      enabled: enabled,
      child: GestureDetector(
        onTap: onTap,
        child: Opacity(
          opacity: enabled ? 1 : 0.45,
          child: Container(
            height: 60,
            decoration: BoxDecoration(
              color: bottom,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: _ink, width: 3),
            ),
            padding: const EdgeInsets.only(bottom: 5),
            child: Container(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(11),
                gradient: LinearGradient(
                    begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color.lerp(top, Colors.white, 0.25)!, top]),
              ),
              alignment: Alignment.center,
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                Icon(icon, color: Colors.white, shadows: _outline),
                const SizedBox(width: 8),
                Text(label, style: _display(22)),
              ]),
            ),
          ),
        ),
      ),
    );
  }
}

class _BackendBar extends StatelessWidget {
  const _BackendBar({required this.online, required this.note, required this.onRetry});
  final bool? online;
  final String note;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final color = online == null ? Colors.white54 : (online! ? _green : _red);
    return Material(
      color: Colors.black38,
      borderRadius: BorderRadius.circular(12),
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: onRetry,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
          child: Row(children: [
            Icon(Icons.circle, size: 12, color: color),
            const SizedBox(width: 8),
            Expanded(child: Text('War Room: $note', style: const TextStyle(color: Colors.white))),
            const Icon(Icons.refresh, size: 18, color: Colors.white54),
          ]),
        ),
      ),
    );
  }
}
