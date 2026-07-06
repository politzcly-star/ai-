export type PasswordStrength = 'weak' | 'medium' | 'strong' | '';

export function calculatePasswordStrength(pwd: string): PasswordStrength {
  if (!pwd) return '';
  const len = pwd.length;
  if (len < 8) return 'weak';
  const hasUpperCase = /[A-Z]/.test(pwd);
  const hasLowerCase = /[a-z]/.test(pwd);
  const hasNumber = /[0-9]/.test(pwd);
  const hasMixedCase = hasUpperCase && hasLowerCase;
  const varietyCount = [hasUpperCase, hasLowerCase, hasNumber, /[^A-Za-z0-9]/.test(pwd)].filter(Boolean).length;
  if (len >= 16) return 'strong';
  if (len >= 12 && (hasMixedCase || hasNumber)) return 'strong';
  if ((len >= 8 && len <= 11 && varietyCount >= 2) || (len >= 12)) return 'medium';
  return 'weak';
}
