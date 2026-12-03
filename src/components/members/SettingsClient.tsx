'use client';

import { useState } from 'react';
import { MapPin, Save } from 'lucide-react';
import { toast } from 'sonner';
import type { Gym } from '@/types/domain';
import { updateGymSettings } from '@/lib/api';
import { toUserMessage } from '@/lib/errors';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function SettingsClient({ gym }: { gym: Gym }) {
  const [name, setName] = useState(gym.name);
  const [city, setCity] = useState(gym.city ?? '');
  const [address, setAddress] = useState(gym.address ?? '');
  const [phone, setPhone] = useState(gym.phone ?? '');
  const [capacity, setCapacity] = useState(String(gym.capacity));
  const [geofenceEnforced, setGeofenceEnforced] = useState(gym.geofence_enforced);
  const [radiusM, setRadiusM] = useState(gym.geofence_radius_m);
  const [lat, setLat] = useState(gym.lat !== null ? String(gym.lat) : '');
  const [lng, setLng] = useState(gym.lng !== null ? String(gym.lng) : '');
  const [saving, setSaving] = useState(false);

  const handleUseMyLocation = () => {
    if (!('geolocation' in navigator)) {
      toast.error('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
        toast.success('Coordinates updated from current location');
      },
      () => {
        toast.error('Could not access location. Check browser permissions.');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateGymSettings(gym.id, {
        name,
        city,
        address,
        phone,
        capacity: Number(capacity),
        geofence_enforced: geofenceEnforced,
        geofence_radius_m: radiusM,
        lat: lat ? Number(lat) : null,
        lng: lng ? Number(lng) : null,
      });
      toast.success('Settings saved');
    } catch (err) {
      toast.error(toUserMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Gym Profile</CardTitle>
          <CardDescription>Displayed on the Member Pass and Gym page.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="g-name">Gym Name *</Label>
              <Input id="g-name" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="g-city">City</Label>
              <Input id="g-city" value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="g-addr">Address</Label>
            <Input id="g-addr" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="g-phone">Phone</Label>
              <Input
                id="g-phone"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="g-cap">Floor Capacity</Label>
              <Input
                id="g-cap"
                type="number"
                required
                min={1}
                max={10000}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>Check-in Security (Geofence)</CardTitle>
            <CardDescription>
              Require members to be physically near the gym when scanning the QR code. Use Demo
              Controls to test Near / Far / Denied.
            </CardDescription>
          </div>
          <Switch
            checked={geofenceEnforced}
            onCheckedChange={setGeofenceEnforced}
            aria-label="Enforce geofence"
          />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <Label htmlFor="g-rad">Allowed Radius</Label>
              <span className="font-mono font-semibold text-accent">{radiusM} m</span>
            </div>
            <input
              id="g-rad"
              type="range"
              min={30}
              max={2000}
              step={10}
              value={radiusM}
              onChange={(e) => setRadiusM(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="g-lat">Latitude</Label>
              <Input
                id="g-lat"
                type="number"
                step="any"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                placeholder="17.4948"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="g-lng">Longitude</Label>
              <Input
                id="g-lng"
                type="number"
                step="any"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                placeholder="78.3996"
              />
            </div>
          </div>

          <Button type="button" variant="outline" size="sm" onClick={handleUseMyLocation}>
            <MapPin className="h-3.5 w-3.5" />
            Use my current location
          </Button>
        </CardContent>
      </Card>

      <Button type="submit" disabled={saving}>
        <Save className="h-4 w-4" />
        {saving ? 'Saving…' : 'Save Settings'}
      </Button>
    </form>
  );
}
