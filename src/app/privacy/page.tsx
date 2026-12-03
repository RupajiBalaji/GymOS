import Link from 'next/link';

export default function PrivacyPage() {
  return (
    <main id="main-content" className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="font-display text-3xl font-bold">Privacy Policy</h1>
      <p className="mt-4 text-sm text-muted leading-relaxed">
        Your personal workout sessions, sets, meal logs, water intake, and body metrics belong
        exclusively to you. Gym staff and platform administrators cannot view your private fitness
        or diet data — enforced by database Row-Level Security.
      </p>
      <p className="mt-3 text-sm text-muted leading-relaxed">
        Your gym can see your membership profile, subscription history, and attendance check-ins
        at that gym.
      </p>
      <Link href="/signup" className="mt-6 inline-block text-sm font-semibold text-accent hover:underline">
        ← Back to sign up
      </Link>
    </main>
  );
}
