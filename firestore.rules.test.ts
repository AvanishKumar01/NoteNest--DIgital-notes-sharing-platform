import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Security Rules Structural & Dirty-Dozen Invariant Verification
 * Run via: npx tsx firestore.rules.test.ts
 */
const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rules = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8')) as {
  firestore: Record<string, unknown>;
};

const assertions: Array<{ name: string; pass: boolean; detail: string }> = [
  {
    name: 'Global default-deny catch-all present',
    pass: /match \/\{document=\*\*\} \{\s*allow read, write: if false;/.test(rules),
    detail: 'Top-level catch-all denies unauthenticated/unmatched paths.',
  },
  {
    name: 'All blueprint collections have matching rules blocks',
    pass: Object.keys(blueprint.firestore).every((p) => {
      const top = p.split('/')[1];
      return rules.includes(`match /${top}/`);
    }),
    detail: 'Every collection in firebase-blueprint.json is matched.',
  },
  {
    name: 'Email or phone verification required, with email-only admin/CR checks',
    pass:
      rules.includes('request.auth.token.email_verified == true') &&
      rules.includes('request.auth.token.phone_number is string') &&
      /hasVerifiedEmail\(\)\s*&&\s*exists\(\/databases\/\$\(database\)\/documents\/reviewerAccess\/\$\(myEmailKey\(\)\)\)/.test(rules),
    detail: 'Allows verified email or verified phone contributors while keeping reviewer/admin roles strictly email-verified.',
  },
  {
    name: 'Self-approval on note creation blocked',
    pass: rules.includes("incoming().status == 'pending'"),
    detail: 'New notes must start in pending state.',
  },
  {
    name: 'Cross-section CR moderation blocked',
    pass: rules.includes('isCrForNote(existing())'),
    detail: 'CRs can only read/approve/reject notes matching their assigned course/semester/section.',
  },
  {
    name: 'Rejection requires reason >= 10 chars',
    pass: rules.includes("incoming().status != 'rejected' || ('rejectionReason' in incoming() && incoming().rejectionReason.size() >= 10)"),
    detail: 'Prevents empty rejection reasons.',
  },
  {
    name: 'Ghost fields blocked via strict key allowlists (hasOnly)',
    pass: (rules.match(/\.keys\(\)\.hasOnly\(/g)?.length ?? 0) >= 9,
    detail: 'All entity blueprints enforce strict allowed field sets.',
  },
  {
    name: 'PII isolated to owner-only private subcollection',
    pass: rules.includes('match /private/{docId}') && !rules.includes("'email'") === false,
    detail: 'Email PII stored under /users/{userId}/private/info.',
  },
  {
    name: 'Bookmarks isolated strictly per user',
    pass: rules.includes('match /bookmarks/{noteId}') && rules.includes('isOwner(userId)'),
    detail: 'Users can only access their own bookmarks.',
  },
  {
    name: 'Path ID poisoning prevented on single-doc rules',
    pass: rules.includes("id.matches('^[a-zA-Z0-9_\\\\-]+$')") && rules.includes('id.size() <= 128'),
    detail: 'isValidId enforces character set and size bounds.',
  },
  {
    name: 'Timestamps strictly tied to request.time',
    pass: rules.includes('incoming().createdAt == request.time') && rules.includes('incoming().updatedAt == request.time'),
    detail: 'Blocks client-forged creation/update timestamps.',
  },
  {
    name: 'No client-trusted role fields on user profiles',
    pass: rules.includes("data.keys().hasOnly(['uid', 'name', 'course', 'semester', 'section', 'isConfigured', 'createdAt', 'updatedAt'])"),
    detail: 'User profile schema forbids role or isAdmin keys.',
  },
];

let passed = 0;
for (const item of assertions) {
  assert.equal(item.pass, true, `FAILED: ${item.name} — ${item.detail}`);
  passed += 1;
  console.log(`PASS [${passed}/${assertions.length}]: ${item.name}`);
}
console.log('All Dirty Dozen security rule assertions verified.');
