import { DatabaseSync } from 'node:sqlite';
import { hashPassword, sha256 } from '../utils/crypto.js';
import { logger } from './logger.js';

export function seedDatabase(db: DatabaseSync, demoPassword: string): void {
  const existingUser = db.prepare('SELECT id FROM users LIMIT 1').get();
  if (existingUser) {
    return;
  }

  const nowIso = new Date().toISOString();
  const demoHash = hashPassword(demoPassword);

  db.exec('BEGIN IMMEDIATE');
  try {
    const insertCollege = db.prepare(
      'INSERT INTO colleges (id, name, email_domain, active, created_at) VALUES (?, ?, ?, ?, ?)'
    );
    const colleges: Array<[string, string, string]> = [
      ['col-nitt', 'NIT Trichy', 'nitt.edu'],
      ['col-iitm', 'IIT Madras', 'iitm.ac.in'],
      ['col-bits', 'BITS Pilani', 'pilani.bits-pilani.ac.in'],
      ['col-nitk', 'NIT Surathkal', 'nitk.edu.in'],
    ];
    for (const [id, name, domain] of colleges) {
      insertCollege.run(id, name, domain, 1, nowIso);
    }

    const insertCategory = db.prepare(
      'INSERT INTO categories (id, name, active, created_at) VALUES (?, ?, ?, ?)'
    );
    const categories: Array<[string, string]> = [
      ['cat-elec', 'Electronics'],
      ['cat-lab', 'Lab Gear'],
      ['cat-notes', 'Notes'],
      ['cat-books', 'Books'],
      ['cat-hostel', 'Hostel Essentials'],
      ['cat-stationery', 'Stationery'],
      ['cat-sports', 'Sports Equipment'],
    ];
    for (const [id, name] of categories) {
      insertCategory.run(id, name, 1, nowIso);
    }

    db.prepare(
      'INSERT INTO app_policies (key, value, updated_at) VALUES (?, ?, ?)'
    ).run('pre_moderation_enabled', 'false', nowIso);

    const insertUser = db.prepare(`
      INSERT INTO users (
        id, name, email, password_hash, college, department, hostel, swaps_count,
        role, verification_status, suspension_reason, avatar_url, initials,
        show_department, show_hostel, allow_handover_contact, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const users: Array<
      [string, string, string, string, string, string, number, string, string, string | null, string, number, number, number]
    > = [
      ['user-aarav', 'Aarav T.', 'aarav.t@nitt.edu', 'NIT Trichy', 'B.Tech ECE', 'Coral Hostel', 3, 'student', 'Verified', null, 'AT', 1, 1, 1],
      ['user-ananya', 'Ananya R.', 'ananya.r@nitt.edu', 'NIT Trichy', 'M.Tech VLSI', 'Amber Hostel', 4, 'student', 'Verified', 'https://lh3.googleusercontent.com/aida/ALJJyrA6pbrDugRTAifJ1dSQhB3_C9U8bIYiBgSSm1hdUu25enycfYMpJ6g_J4aUFpli4IBsJ83vo1Nz3TPNLqXWyezxkWkS8wuzHvy3PH1VrHB3GHKVACbV7LgDF0H3WbR0KuowtJC2lLItw3nkGcr6oo8Z521SF7gDzs7_HH-in3JulKRXWhM3qOyZtsxwp43MlawF5TAqPmcXuftV4tfN_MfjzBJPFCm0FUDV_o24VooIECfztJRjZg', 'AR', 1, 1, 1],
      ['user-karthik', 'Karthik V.', 'karthik.v@nitt.edu', 'NIT Trichy', 'B.Tech ChemE', 'Garnet Hostel', 6, 'student', 'Verified', null, 'KV', 1, 1, 1],
      ['user-meera', 'Meera S.', 'meera.s@nitt.edu', 'NIT Trichy', 'B.Tech ECE', 'Opal Hostel', 9, 'student', 'Verified', null, 'MS', 1, 1, 1],
      ['user-rohan', 'Rohan K.', 'rohan.k@nitt.edu', 'NIT Trichy', 'B.Tech Mech', 'Zircon Hostel', 11, 'student', 'Verified', null, 'RK', 1, 1, 1],
      ['user-siddharth', 'Siddharth M.', 'siddharth.m@nitt.edu', 'NIT Trichy', 'B.Tech Civil', 'Agate Hostel', 3, 'student', 'Verified', null, 'SM', 1, 1, 1],
      ['user-divya', 'Divya N.', 'divya.n@nitt.edu', 'NIT Trichy', 'B.Tech CSE', 'Opal Hostel', 7, 'student', 'Verified', null, 'DN', 1, 1, 1],
      ['user-vikram', 'Vikram P.', 'vikram.p@nitt.edu', 'NIT Trichy', 'B.Tech ICE', 'Jade Hostel', 0, 'student', 'Pending', null, 'VP', 1, 1, 0],
      ['user-admin', 'Campus Moderator', 'moderation@reloop.nitt.edu', 'NIT Trichy', 'Student Affairs Ops', 'Admin Block', 0, 'admin', 'Verified', null, 'CM', 1, 0, 0],
    ];

    for (const u of users) {
      insertUser.run(
        u[0], u[1], u[2], demoHash, u[3], u[4], u[5], u[6],
        u[7], u[8], null, u[9], u[10], u[11], u[12], u[13], nowIso, nowIso
      );
    }

    // Seed demo OTP "123456" for pending demo account user-vikram
    db.prepare(
      `INSERT INTO verification_tokens (id, user_id, purpose, token_hash, expires_at, used_at, created_at)
       VALUES (?, ?, 'verify_affiliation', ?, ?, NULL, ?)`
    ).run(
      'tok-seed-vikram',
      'user-vikram',
      sha256('123456'),
      new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
      nowIso
    );

    const insertListing = db.prepare(`
      INSERT INTO listings (
        id, code, title, category, type, status, price_inr, exchange_for, condition,
        campus_scope, notes, image_url, image_alt, owner_id, handover_spot,
        handover_guidance, moderation_reason, created_at_ms, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const nowMs = Date.now();
    const listings: Array<
      [string, string, string, string, string, string, number | null, string, string, string, string, string, string, string, string, string, number]
    > = [
      [
        'rl-4082', '#RL-4082', 'Casio fx-991EX ClassWiz Scientific Calculator',
        'Electronics', 'Exchange', 'Active', null,
        'Cotton Lab Coat (Size M) or GATE ECE Printed Notes', 'Good · Clean',
        'NIT Trichy Only',
        'Used for two semesters in VLSI coursework. Solar + battery both work reliably, includes the original slide-on hard cover.',
        'https://lh3.googleusercontent.com/aida/ALJJyrBN3gBvJggwg0MkIZ7vZEEK9z2QttYXvL-Cz9fxxp8YjqrsrWfzOz1B6oo9SrB0w5ZbSCRUg7j8He-2AvHZ6BXQpyTBTimrRB2QF8W-1i_Dyb-zMSY0UGcDJFHSKM1ntcBZyYSIBed7HiqePyoLiGIFhEN8cf9JtPqXAvbKjX-9Y0GNnaqc1-gKKEVXerH9iNkb6cqxpnqA8nAMviNJmBRUxnJkoyBMtct1HydlUC8yez4hN2xkXzcxcA',
        'Casio fx-991EX Scientific Calculator on engineering notebook',
        'user-ananya', 'Orion Central Library steps',
        'Inspect item condition before confirming. Suggested spot: Orion Central Library steps.',
        nowMs - 2 * 3600 * 1000,
      ],
      [
        'rl-4089', '#RL-4089', '100% Cotton Chemistry & Engineering Lab Coat (Size M)',
        'Lab Gear', 'Exchange', 'Active', null,
        'Casio fx-991EX Calculator or Drafter Tube', 'Like New',
        'NIT Trichy Only',
        'Freshly laundered heavy cotton lab coat worn for one semester in Engineering Chemistry lab. Zero chemical stains, all snap buttons intact.',
        '/src/assets/images/item_lab_coat_1796286708571.jpg',
        'Folded white cotton engineering laboratory coat on oak desk',
        'user-karthik', 'LHC Main Foyer benches',
        'Try sizing over your shirt before confirming. Suggested spot: LHC Main Foyer benches.',
        nowMs - 45 * 60 * 1000,
      ],
      [
        'rl-4076', '#RL-4076', 'GATE ECE Printed & Tabbed Network Theory Notes',
        'Notes', 'Sale', 'Active', 220,
        'Complete spiral-bound 220-page booklet · Direct campus pickup', 'Good · Clean',
        'NIT Trichy Only',
        'Complete spiral-bound Network Theory & Signals module with solved PYQs (2015–2025) and color-coded theorem tabs for quick revision.',
        '/src/assets/images/item_gate_notes_1796286709402.jpg',
        'Spiral-bound GATE ECE engineering study notes with pastel tabs',
        'user-meera', 'Orion Central Library steps',
        'Flip through all chapters to check completeness. Payment arranged directly at handover.',
        nowMs - 4 * 3600 * 1000,
      ],
      [
        'rl-4064', '#RL-4064', 'Articulated Matte Charcoal LED Study Desk Lamp',
        'Hostel Essentials', 'Donation', 'Active', null,
        'Free donation for 1st/2nd year hostelites · No payment', 'Good · Clean',
        'NIT Trichy Only',
        'Warm 3000K flicker-free LED lamp with weighted base and 1.8m cord. Passing it on before final-year hostel clearance.',
        '/src/assets/images/item_desk_lamp_1796286709061.jpg',
        'Minimalist matte charcoal articulated LED study desk lamp',
        'user-rohan', 'GJCH Cafeteria entrance',
        'Plug in at GJCH socket to verify brightness before taking. Suggested spot: GJCH Cafeteria entrance.',
        nowMs - 24 * 3600 * 1000,
      ],
      [
        'rl-4058', '#RL-4058', 'Heavy-Duty Bicycle U-Lock + 1.2m Steel Cable',
        'Hostel Essentials', 'Sale', 'Active', 450,
        'Includes 2 original keys & braided cable · Campus pickup', 'Good · Clean',
        'NIT Trichy Only',
        'Hardened steel shackle U-lock with two original keys and coated security cable. Essential for parking near Orion and Mega Mess.',
        '/src/assets/images/item_bicycle_lock_1796286709816.jpg',
        'Heavy-duty matte black bicycle U-lock with steel cable on stone steps',
        'user-siddharth', 'Amber Hostel Gate',
        'Test both spare keys on the shackle cylinder. Suggested spot: Amber Hostel Gate.',
        nowMs - 48 * 3600 * 1000,
      ],
      [
        'rl-4051', '#RL-4051', 'Introduction to Algorithms (CLRS 4th Ed. Hardcover)',
        'Books', 'Sale', 'Active', 580,
        'Clean MIT Press hardcover · Original MRP ₹1,350', 'Well Used',
        'NIT Trichy Only',
        'Fourth edition MIT Press hardcover. Clean pages with zero ink markings, intact binding and ribbon bookmark.',
        '/src/assets/images/item_textbook_clrs_1796286710970.jpg',
        'Hardcover Introduction to Algorithms textbook on wooden desk',
        'user-divya', 'Octagon Computer Center steps',
        'Inspect binding and pages at Octagon Computer Center steps during weekday lunch hours.',
        nowMs - 72 * 3600 * 1000,
      ],
      [
        'rl-4044', '#RL-4044', 'Breadboard + Jumper Wire Kit & Digital Multimeter Probes',
        'Electronics', 'Exchange', 'Active', null,
        'Engineering Drawing Mini-Drafter or Arduino Nano', 'Like New',
        'NIT Trichy Only',
        'Two 830-tie-point solderless breadboards, 65 male-to-male jumper wires, and unused silicone multimeter probe pair.',
        'svg:breadboard',
        'Breadboard and jumper wire kit schematic illustration',
        'user-aarav', 'Orion Central Library steps',
        'Inspect pin rows and probe continuity before swap. Suggested spot: Orion Central Library steps.',
        nowMs - 96 * 3600 * 1000,
      ],
      // Historical completed listings backing seed completion records
      [
        'rl-4012', '#RL-4012', 'Signals & Systems Textbook (Oppenheim)',
        'Books', 'Sale', 'Completed', 300,
        'Campus handover', 'Good · Clean',
        'NIT Trichy Only',
        'Completed campus textbook transfer.',
        '/src/assets/images/item_textbook_clrs_1796286710970.jpg',
        'Signals & Systems Textbook',
        'user-ananya', 'Orion Central Library steps',
        'Handover completed.',
        nowMs - 5 * 24 * 3600 * 1000,
      ],
      [
        'rl-4019', '#RL-4019', 'Arduino Uno R3 Starter Kit',
        'Electronics', 'Exchange', 'Completed', null,
        'Digital Logic Lab Kit', 'Like New',
        'NIT Trichy Only',
        'Completed electronics kit swap.',
        'svg:breadboard',
        'Arduino Uno R3 Starter Kit',
        'user-karthik', 'LHC Main Foyer benches',
        'Handover completed.',
        nowMs - 4 * 24 * 3600 * 1000,
      ],
      [
        'rl-4025', '#RL-4025', 'Dorm Kettle & Extension Board',
        'Hostel Essentials', 'Donation', 'Completed', null,
        'Free donation · No payment required', 'Good · Clean',
        'NIT Trichy Only',
        'Completed donation handover.',
        '/src/assets/images/item_desk_lamp_1796286709061.jpg',
        'Dorm Kettle & Extension Board',
        'user-rohan', 'Amber Hostel Gate',
        'Handover completed.',
        nowMs - 3 * 24 * 3600 * 1000,
      ],
    ];

    for (const l of listings) {
      insertListing.run(
        l[0], l[1], l[2], l[3], l[4], l[5], l[6], l[7], l[8],
        l[9], l[10], l[11], l[12], l[13], l[14], l[15], null, l[16], nowIso
      );
    }

    db.prepare(
      'INSERT INTO saved_listings (user_id, listing_id, created_at) VALUES (?, ?, ?)'
    ).run('user-aarav', 'rl-4089', nowIso);

    db.prepare(`
      INSERT INTO interaction_requests (
        id, listing_id, listing_code, listing_title, listing_type, listing_image,
        owner_id, proposer_id, offered_item, message, proposed_time, handover_spot,
        status, owner_confirmed, proposer_confirmed, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'req-101',
      'rl-4044',
      '#RL-4044',
      'Breadboard + Jumper Wire Kit & Digital Multimeter Probes',
      'Exchange',
      'svg:breadboard',
      'user-aarav',
      'user-rohan',
      'Omega Mini-Drafter with carrying case',
      'Hey Aarav, I finished ED lab last sem and have a clean mini-drafter ready to swap.',
      'Today, 5:30 PM',
      'Orion Central Library steps',
      'Requested',
      0,
      0,
      new Date(nowMs - 3600 * 1000).toISOString(),
      nowIso
    );

    const insertComp = db.prepare(`
      INSERT INTO completion_records (
        id, listing_id, listing_code, listing_type, category, owner_id, recipient_id,
        excluded_from_kpis, completed_at, month_key
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertComp.run('comp-01', 'rl-4012', '#RL-4012', 'Sale', 'Books', 'user-ananya', 'user-aarav', 0, '2026-12-01T14:20:00Z', '2026-12');
    insertComp.run('comp-02', 'rl-4019', '#RL-4019', 'Exchange', 'Electronics', 'user-karthik', 'user-meera', 0, '2026-12-02T11:05:00Z', '2026-12');
    insertComp.run('comp-03', 'rl-4025', '#RL-4025', 'Donation', 'Hostel Essentials', 'user-rohan', 'user-siddharth', 0, '2026-12-02T17:45:00Z', '2026-12');

    const insertNotif = db.prepare(`
      INSERT INTO notifications (id, user_id, title, body, listing_id, read, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertNotif.run(
      'notif-1',
      'user-aarav',
      'New exchange proposal on #RL-4044',
      'Rohan K. offered an Omega Mini-Drafter with carrying case at Orion Central Library steps.',
      'rl-4044',
      0,
      new Date(nowMs - 3600 * 1000).toISOString()
    );
    insertNotif.run(
      'notif-2',
      'user-aarav',
      'Campus affiliation verified',
      'Your NIT Trichy student profile is verified for Sale, Exchange, and Donation workflows.',
      null,
      1,
      new Date(nowMs - 2 * 24 * 3600 * 1000).toISOString()
    );

    db.prepare(`
      INSERT INTO reports (
        id, listing_id, listing_code, listing_title, reporter_id, reason, details,
        status, resolution_note, resolved_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'rep-201',
      'rl-4058',
      '#RL-4058',
      'Heavy-Duty Bicycle U-Lock + 1.2m Steel Cable',
      'user-meera',
      'Duplicate listing check',
      'Saw a similar U-lock listed last week; checking if still active.',
      'Open',
      null,
      null,
      new Date(nowMs - 3 * 3600 * 1000).toISOString(),
      nowIso
    );

    const insertAudit = db.prepare(`
      INSERT INTO audit_logs (
        id, actor_id, actor_name, action, target_type, target_id,
        previous_state, new_state, reason, timestamp
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertAudit.run(
      'audit-1',
      'user-admin',
      'Campus Moderator',
      'VERIFIED_STUDENT',
      'user',
      'user-aarav',
      'Pending',
      'Verified',
      'Institutional @nitt.edu email verification confirmed',
      '2026-12-01 09:30 IST'
    );
    insertAudit.run(
      'audit-2',
      'user-admin',
      'Campus Moderator',
      'POLICY_SET',
      'policy',
      'pre-moderation',
      'Enabled',
      'Post-Moderation',
      'Pilot phase post-moderation enabled for verified NIT Trichy accounts',
      '2026-12-01 09:45 IST'
    );

    db.exec('COMMIT');
    logger.info('Seeded ReLoop database with initial pilot data');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
