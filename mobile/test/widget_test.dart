import 'package:clashforge_mobile/main.dart';
import 'package:flutter/widgets.dart' show Scrollable;
import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('settings load from native side and start sends them', (tester) async {
    MethodCall? started;
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(const MethodChannel('warroom'), (call) async {
      switch (call.method) {
        case 'load':
          return {'baseUrl': 'http://127.0.0.1:8000', 'th': 14, 'playstyle': 'air', 'heroes': ['Archer Queen'], 'running': false};
        case 'canDrawOverlays':
          return true;
        case 'start':
          started = call;
          return true;
      }
      return null;
    });

    await tester.pumpWidget(const WarRoomApp());
    await tester.pumpAndSettle();
    await tester.tap(find.text('Bubble'));  // settings live on the Bubble tab
    await tester.pumpAndSettle();
    expect(find.text('Town Hall 14'), findsOneWidget);

    await tester.tap(find.text('Air'));  // style tiles and TH badges are tappable
    await tester.pump();

    await tester.scrollUntilVisible(find.text('START THE BUBBLE'), 150, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(find.text('START THE BUBBLE'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('START THE BUBBLE'));
    await tester.pumpAndSettle();
    final args = Map<String, dynamic>.from(started!.arguments as Map);
    expect(args['th'], 14);
    expect(args['playstyle'], 'air');
    expect(args['heroes'], ['Archer Queen']);
    expect(args['marks'], true); // attack marks default on
    await tester.ensureVisible(find.textContaining('Bubble is on'));  // status sits below the fold
    expect(find.textContaining('Bubble is on'), findsOneWidget);
  });

  testWidgets('a saved account shows profile, progress, tasks and the Town Hall trim', (tester) async {
    final acc = {
      'tag': '#2PP', 'name': 'kavi', 'town_hall': 17, 'exp_level': 192, 'trophies': 5412, 'best_trophies': 5630,
      'war_stars': 1500, 'league': 'Legend League', 'clan': 'Dragons', 'role': 'Co-Leader',
      'progress': {'level': 1001, 'max': 1121, 'pct': 89},
      'groups': {
        for (final g in ['heroes', 'pets', 'troops', 'spells', 'sieges', 'equipment'])
          g: {'level': 9, 'max': 10, 'pct': 90, 'items': g == 'heroes' ? [{'name': 'Archer Queen', 'level': 90, 'max': 105}] : []},
      },
      'tasks': ['Builder: upgrade Archer Queen (90/105)'],
    };
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(const MethodChannel('warroom'), (call) async {
      if (call.method == 'load') {
        final alt = Map<String, dynamic>.from(acc)..addAll({'tag': '#9QQ', 'name': 'alt', 'town_hall': 12});
        return {'baseUrl': 'http://127.0.0.1:8000', 'th': 17, 'playstyle': 'ground', 'heroes': ['Archer Queen'],
          'running': false, 'tag': '#2PP', 'account': jsonEncode(acc), 'reminders': false,
          'accounts': jsonEncode({'#2PP': acc, '#9QQ': alt}),
          'hud': jsonEncode({'gold': 782182, 'elixir': 1706927, 'dark_elixir': 259277, 'gems': 2190,
            'builders_free': 5, 'builders_total': 6}),
          'hudAt': DateTime.now().millisecondsSinceEpoch};
      }
      return call.method == 'canDrawOverlays' ? true : null;
    });
    await tester.pumpWidget(const WarRoomApp());
    await tester.pumpAndSettle();
    expect(find.text('kavi'), findsOneWidget);
    expect(find.text('Co-Leader · Dragons'), findsOneWidget);
    expect(find.text('Archer Queen 90/105'), findsOneWidget);
    expect(find.text('alt · TH12'), findsOneWidget);  // second linked account, one tap to switch
    await tester.scrollUntilVisible(find.text('782,182'), 150, scrollable: find.byType(Scrollable).first);
    expect(find.text('5 of 6 builders free'), findsOneWidget);
    await tester.scrollUntilVisible(find.text('89%'), 150, scrollable: find.byType(Scrollable).first);
    expect(find.text('1001 / 1121 levels'), findsOneWidget);
    await tester.scrollUntilVisible(find.text('Builder: upgrade Archer Queen (90/105)'), 150, scrollable: find.byType(Scrollable).first);
    await tester.scrollUntilVisible(find.text('TURN ON REMINDERS'), 150, scrollable: find.byType(Scrollable).first);
  });

  test('base layout links: only Clash of Clans OpenLayout links, Town Hall read from the id', () {
    const ok = 'https://link.clashofclans.com/en?action=OpenLayout&id=TH17%3AHV%3AAAAAHQAAAAKlXH';
    expect(isLayoutLink(ok), isTrue);
    expect(layoutTownHall(ok), 17);
    expect(isLayoutLink('https://link.clashofclans.com/en?action=OpenPlayerProfile&tag=2PP'), isFalse);
    expect(isLayoutLink('https://evil.example/en?action=OpenLayout&id=TH17%3AHV'), isFalse);
    expect(isLayoutLink('http://link.clashofclans.com/en?action=OpenLayout&id=TH9'), isFalse); // https only
    expect(isLayoutLink('not a link'), isFalse);
    expect(layoutTownHall('https://link.clashofclans.com/en?action=OpenLayout&id=BB%3AAAA'), isNull);
  });
}
