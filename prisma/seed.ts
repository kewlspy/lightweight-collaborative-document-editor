import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const SEED_USERS = [
  { email: "alice@example.com", name: "Alice Nguyen" },
  { email: "bob@example.com", name: "Bob Okafor" },
  { email: "carol@example.com", name: "Carol Mendez" },
];

async function main() {
  // Upsert users so re-running the seed against an existing database is safe.
  const [alice, bob] = await Promise.all(
    SEED_USERS.map((u) =>
      prisma.user.upsert({
        where: { email: u.email },
        update: { name: u.name },
        create: u,
      }),
    ),
  );

  // Documents are keyed on (ownerId, title) for idempotency, which isn't a
  // DB-level unique constraint — real users may have duplicate titles — so
  // find-then-create rather than upsert.
  async function ensureDocument(ownerId: string, title: string, content: string) {
    const existing = await prisma.document.findFirst({ where: { ownerId, title } });
    if (existing) {
      return prisma.document.update({ where: { id: existing.id }, data: { content } });
    }
    return prisma.document.create({ data: { ownerId, title, content } });
  }

  const aliceWelcome = await ensureDocument(
    alice.id,
    "Welcome to Collab Docs",
    [
      "<h1>Welcome to Collab Docs</h1>",
      "<p>This document is seeded so there's something to look at on first login. ",
      "Try <strong>bold</strong>, <em>italic</em>, and <u>underline</u> from the toolbar above.</p>",
      "<h2>What you can do</h2>",
      "<ul>",
      "<li>Format text with headings, lists, and marks</li>",
      "<li>Share a document with another user</li>",
      "<li>Upload a <code>.txt</code> or <code>.md</code> file as a new document</li>",
      "</ul>",
      "<p>Edits autosave a moment after you stop typing.</p>",
    ].join(""),
  );

  await ensureDocument(
    alice.id,
    "Q3 Planning Notes",
    [
      "<h2>Q3 Planning Notes</h2>",
      "<p>A second document owned by Alice, so <strong>My Docs</strong> has more than one row.</p>",
      "<ol>",
      "<li>Ship the editor</li>",
      "<li>Ship sharing</li>",
      "<li>Write the docs</li>",
      "</ol>",
    ].join(""),
  );

  const bobDoc = await ensureDocument(
    bob.id,
    "Bob's Shared Roadmap",
    [
      "<h1>Bob's Shared Roadmap</h1>",
      "<p>Bob owns this document and shared it with Alice. It should appear under ",
      "<strong>Shared with me</strong> for Alice, and under <strong>My Docs</strong> for Bob.</p>",
      "<ul><li>Carol should not see this at all</li></ul>",
    ].join(""),
  );

  // Bob shares his doc with Alice. Composite unique makes this idempotent.
  await prisma.documentShare.upsert({
    where: {
      documentId_sharedWithUserId: { documentId: bobDoc.id, sharedWithUserId: alice.id },
    },
    update: {},
    create: { documentId: bobDoc.id, sharedWithUserId: alice.id, permission: "EDIT" },
  });

  // Carol is intentionally left with no documents and no shares — she is the
  // empty-state fixture and the "unauthorized stranger" in the access tests.
  console.log(`Seeded ${SEED_USERS.length} users.`);
  console.log(`  Alice owns 2 documents, and can see Bob's shared roadmap.`);
  console.log(`  Bob owns 1 document ("${bobDoc.title}"), shared with Alice.`);
  console.log(`  Carol owns nothing — empty state / access-control fixture.`);
  console.log(`  Alice's welcome doc id: ${aliceWelcome.id}`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
