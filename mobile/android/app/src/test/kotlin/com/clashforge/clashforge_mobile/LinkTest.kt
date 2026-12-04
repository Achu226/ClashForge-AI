package com.clashforge.clashforge_mobile

import org.junit.Assert.assertEquals
import org.junit.Test

class LinkTest {
    /** The phone accepts a relayed tunnel address only with this signature: it must match backend/scripts/tunnel.py. */
    @Test fun signatureMatchesTheLaptop() {
        assertEquals("ce2f5176f968eac261717570745ebe663f113858a57261f73344eb98cf72df3a", Link.sign("https://a-b.trycloudflare.com", "test-key"))
    }
}
