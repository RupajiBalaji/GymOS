'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import jsQR from 'jsqr';
import { Camera, QrCode, Info } from 'lucide-react';
import { useAuth } from '@/hooks/use-gymos';
import { getGymById, listActiveGyms } from '@/lib/api';
import type { Gym } from '@/types/domain';
import { pickPrimaryMembership } from '@/lib/membership';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function MemberScanPage() {
  const router = useRouter();
  const { hydrated, ctx } = useAuth();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [targetGym, setTargetGym] = useState<Gym | null>(null);

  const primary = pickPrimaryMembership(ctx.memberships);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (primary?.gym_id) {
        const g = await getGymById(primary.gym_id);
        if (active && g) {
          setTargetGym(g);
          return;
        }
      }
      const all = await listActiveGyms();
      if (active) setTargetGym(all[0] ?? null);
    };
    void load();
    return () => {
      active = false;
    };
  }, [primary?.gym_id]);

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
        setCameraError('Camera unavailable or permission denied. Allow camera access or ask the front desk to check you in.');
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

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-wide">Scan Wall QR</h1>
        <p className="text-xs text-muted">
          Point your camera at the gym entrance QR poster to record today&apos;s check-in.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <QrCode className="h-4 w-4 text-accent" />
            Check in at {targetGym?.name ?? 'Gym'}
          </CardTitle>
          <CardDescription>Instant camera QR check-in</CardDescription>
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
                {cameraError || 'Tap "Scan with Camera" below and point at the gym entrance QR poster.'}
              </p>
            </div>
          )}

          <Button
            size="touch"
            className="w-full"
            onClick={() => {
              setCameraError('');
              setCameraActive((v) => !v);
            }}
          >
            <Camera className="h-4 w-4" />
            {cameraActive ? 'Stop Camera' : 'Scan with Camera'}
          </Button>
        </CardContent>
      </Card>

      <p className="flex items-start gap-1.5 text-xs text-muted">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-info" />
        You can also scan the entrance QR poster directly with your phone&apos;s native camera app.
      </p>
    </div>
  );
}
