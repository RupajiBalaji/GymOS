export interface DbErrorLike {
  message?: string;
  code?: string;
  details?: string;
}

export function toUserMessage(error: unknown): string {
  if (!error) return 'Something went wrong. Try again.';

  const err = typeof error === 'string' ? { message: error } : (error as DbErrorLike);
  const msg = (err.message || '').toLowerCase();
  const code = err.code || '';

  if (code === '42501' || msg.includes('forbidden')) {
    return "You don't have permission to do that.";
  }
  if (msg.includes('reason_required')) {
    return 'Please provide a reason.';
  }
  if (msg.includes('member_not_active')) {
    return "This member isn't active.";
  }
  if (msg.includes('member_not_found')) {
    return 'Member record not found.';
  }
  if (msg.includes('plan_not_found')) {
    return 'That plan is no longer available. Refresh and try again.';
  }
  if (msg.includes('same_gym')) {
    return 'Pick a different gym.';
  }
  if (msg.includes('already_decided')) {
    return 'This request has already been processed.';
  }
  if (msg.includes('shift_one_pending')) {
    return 'You already have a pending shift request.';
  }
  if (msg.includes('members_gym_phone_uq')) {
    return 'A member with this phone already exists in this gym.';
  }
  if (msg.includes('members_gym_user_uq')) {
    return 'This user is already a member of this gym.';
  }
  if (msg.includes('gyms_slug_key') || (code === '23505' && msg.includes('slug'))) {
    return 'A gym with this slug already exists.';
  }
  if (msg.includes('invalid login credentials')) {
    return 'Incorrect email or password.';
  }
  if (msg.includes('user already registered') || msg.includes('already been registered')) {
    return 'An account with this email already exists.';
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (code === 'P0002' || msg.includes('not_found')) {
    return 'Record not found.';
  }

  return 'Something went wrong. Try again.';
}
