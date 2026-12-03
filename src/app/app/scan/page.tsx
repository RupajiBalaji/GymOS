'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import jsQR from 'jsqr';
import { Camera, QrCode, Zap, Info } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/use-gymos';
import { getDb } from '@/lib/api';
import { pickPrimaryMembership } from '../layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function MemberScanPage() {
  const router = useRouter();
  const { hydrated, ctx } = useAuth();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');

  useEffect(() => {
    if (!cameraActive) return;
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;

    const start = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (stopped) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const scanFrame = async () => {
          if (stopped) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx2d = canvas.getContext('2d');
            if (ctx2d) {
              ctx2d.drawImage(video, 0, 0, canvas.width, canvas.height);
              const img = ctx2d.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQR(img.data, img.width, img.height);
              if (code?.data) {
                try {
                  const url = new URL(code.data);
                  if (url.pathname.includes('/checkin')) {
                    stopped = true;
                    router.push(`${url.pathname}${url.search}`);
                    return;
                  }
                } catch {
                  // ignore non-URL QR
                }
              }
            }
          }
          raf = requestAnimationFrame(scanFrame);
        };
        raf = requestAnimationFrame(scanFrame);
      } catch {
        setCameraError('Camera unavailable or permission denied. Use "Simulate Scan" below.');
        setCameraActive(false);
      }
    };

    void start();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [cameraActive, router]);

  if (!hydrated) return null;

  const db = getDb();
  const primary = pickPrimaryMembership(ctx.memberships);
  const targetGym = (primary ? db.gyms.find((g) => g.id === primary.gym_id) : null) ?? db.gyms[0];
  const secret = targetGym
    ? db.gym_secrets.find((s) => s.gym_id === targetGym.id)?.checkin_key ?? ''
    : '';

  const handleSimulateScan = () => {
    if (!targetGym) {
      toast.error('No gym found');
      return;
    }
    router.push(`/g/${targetGym.slug}/checkin?k=${encodeURIComponent(secret)}`);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-wide">Scan Wall QR</h1>
        <p className="text-xs text-muted">
          Point your camera at the gym entrance QR poster, or simulate a scan in demo mode.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <QrCode className="h-4 w-4 text-accent" />
            Check in at {targetGym?.name ?? 'Gym'}
          </CardTitle>
          <CardDescription>Instant 1-tap or camera check-in</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {cameraActive ? (
            <div className="overflow-hidden rounded-[12px] border border-accent bg-black">
              <video ref={videoRef} className="aspect-square w-full object-cover" playsInline muted />
              <canvas ref={canvasRef} className="hidden" />
            </div>
          ) : (
            <div className="flex aspect-video flex-col items-center justify-center rounded-[12px] border border-dashed border-border bg-surface-2 p-6 text-center">
              <Camera className="mb-2 h-8 w-8 text-muted" />
              <p className="text-xs text-muted">
                {cameraError || 'Camera preview is off. Start camera or use Simulate Scan.'}
              </p>
            </div>
          )}

          <div className="grid gap-2.5">
            <Button size="touch" onClick={handleSimulateScan}>
              <Zap className="h-4 w-4" />
              Simulate Scan at {targetGym?.name ?? 'Gym'}
            </Button>
            <Button
              size="touch"
              variant="outline"
              onClick={() => {
                setCameraError('');
                setCameraActive((v) => !v);
              }}
            >
              <Camera className="h-4 w-4" />
              {cameraActive ? 'Stop Camera' : 'Scan with Camera'}
            </Button>
          </div>
        </CardContent>
      </Card>

      <p className="flex items-start gap-1.5 text-xs text-muted">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-info" />
        Demo mode: data lives in this browser. Scanning from another device works only after the backend is connected.
      </p>
    </div>
  );
}
