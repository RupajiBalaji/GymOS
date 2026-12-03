'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { Printer, Download, RotateCw, Dumbbell, ExternalLink, Info } from 'lucide-react';
import { toast } from 'sonner';
import { rotateCheckinKey } from '@/lib/api';
import { toUserMessage } from '@/lib/errors';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/shared/CopyButton';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';

export function QrPosterClient({
  slug,
  gymId,
  gymName,
  city,
  checkinKey,
  isOwner,
}: {
  slug: string;
  gymId: string;
  gymName: string;
  city: string | null;
  checkinKey: string;
  isOwner: boolean;
}) {
  const [svgMarkup, setSvgMarkup] = useState('');
  const [pngUrl, setPngUrl] = useState('');
  const [rotateOpen, setRotateOpen] = useState(false);
  const [rotating, setRotating] = useState(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const checkinPath = `/g/${slug}/checkin?k=${checkinKey}`;
  const checkinUrl = `${origin}${checkinPath}`;

  useEffect(() => {
    let active = true;
    QRCode.toString(checkinUrl, {
      type: 'svg',
      errorCorrectionLevel: 'H',
      margin: 2,
      width: 320,
      color: { dark: '#14161A', light: '#FFFFFF' },
    }).then((svg) => {
      if (active) setSvgMarkup(svg);
    });

    QRCode.toDataURL(checkinUrl, {
      errorCorrectionLevel: 'H',
      margin: 2,
      width: 800,
      color: { dark: '#14161A', light: '#FFFFFF' },
    }).then((url) => {
      if (active) setPngUrl(url);
    });

    return () => {
      active = false;
    };
  }, [checkinUrl]);

  const handleRotate = async () => {
    setRotating(true);
    try {
      await rotateCheckinKey(gymId);
      toast.success('QR key rotated! Print a new poster.');
      setRotateOpen(false);
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setRotating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => window.print()}>
          <Printer className="h-4 w-4" />
          Print Poster (A4)
        </Button>
        {pngUrl && (
          <Button variant="outline" asChild>
            <a href={pngUrl} download={`${slug}-checkin-qr.png`}>
              <Download className="h-4 w-4" />
              Download PNG
            </a>
          </Button>
        )}
        <CopyButton text={checkinUrl} label="Copy check-in link" />
        <Button variant="outline" asChild>
          <Link href={checkinPath}>
            <ExternalLink className="h-4 w-4" />
            Test QR Link
          </Link>
        </Button>
        {isOwner && (
          <Button
            variant="outline"
            onClick={() => setRotateOpen(true)}
            className="text-ember hover:text-ember ml-auto"
          >
            <RotateCw className="h-4 w-4" />
            Rotate QR Key
          </Button>
        )}
      </div>

      <p className="flex items-center gap-1.5 text-xs text-muted">
        <Info className="h-3.5 w-3.5 shrink-0 text-info" />
        Demo mode: data lives in this browser. Scanning from another device works only after the backend is connected.
      </p>

      <div
        id="qr-poster-print"
        className="mx-auto max-w-xl rounded-[14px] border border-border bg-white p-8 text-[#14161A] shadow-sm sm:p-12"
      >
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#0B0C0E] text-[#C8F031]">
            <Dumbbell className="h-6 w-6" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#5E636D]">
            {city ? `${city} · ` : ''}GymOS Check-in
          </p>
          <h2 className="mt-1 font-display text-4xl font-bold tracking-wide text-[#14161A] sm:text-5xl">
            {gymName}
          </h2>
          <p className="mt-2 rounded-full bg-[#0B0C0E] px-4 py-1 font-display text-sm font-bold tracking-widest text-[#C8F031]">
            SCAN TO CHECK IN
          </p>

          <div className="my-8 rounded-2xl border-2 border-[#14161A] bg-white p-4">
            {svgMarkup ? (
              <img
                src={`data:image/svg+xml;utf8,${encodeURIComponent(svgMarkup)}`}
                alt={`QR code for ${gymName} check-in`}
                className="h-64 w-64 sm:h-72 sm:w-72"
              />
            ) : (
              <div className="h-64 w-64 animate-pulse bg-gray-100" />
            )}
          </div>

          <div className="grid w-full grid-cols-3 gap-3 border-t border-gray-200 pt-6 text-xs">
            <div>
              <span className="font-mono font-bold text-[#14161A]">1. SCAN</span>
              <p className="mt-0.5 text-[#5E636D]">Open phone camera</p>
            </div>
            <div>
              <span className="font-mono font-bold text-[#14161A]">2. LOG IN</span>
              <p className="mt-0.5 text-[#5E636D]">Use your member email</p>
            </div>
            <div>
              <span className="font-mono font-bold text-[#14161A]">3. YOU&apos;RE IN</span>
              <p className="mt-0.5 text-[#5E636D]">Keep your streak alive</p>
            </div>
          </div>

          <p className="mt-6 break-all font-mono text-[10px] text-[#5E636D]">{checkinUrl}</p>
        </div>
      </div>

      <ConfirmDialog
        open={rotateOpen}
        onOpenChange={setRotateOpen}
        title="Rotate QR Key?"
        description="All previously printed posters will stop working immediately. You will need to print and put up the new poster."
        confirmLabel="Rotate Key"
        destructive
        pending={rotating}
        onConfirm={handleRotate}
      />
    </div>
  );
}
