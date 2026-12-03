import Link from 'next/link';

export default function TermsPage() {
  return (
    <main id="main-content" className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="font-display text-3xl font-bold">Terms of Service</h1>
      <p className="mt-4 text-sm text-muted leading-relaxed">
        GymOS provides gym membership management, QR attendance check-in, and personal fitness
        tracking tools. Subscription payments are recorded manually by your gym desk; GymOS does
        not process financial transactions.
      </p>
      <p className="mt-3 text-sm text-muted leading-relaxed">
        Workout, diet, and calorie estimates are for personal tracking only and do not constitute
        medical advice.
      </p>
      <Link href="/signup" className="mt-6 inline-block text-sm font-semibold text-accent hover:underline">
        ← Back to sign up
      </Link>
    </main>
  );
}
