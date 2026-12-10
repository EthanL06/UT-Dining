export const REQUIRED_APP_ENV_VARS = [
  'EXPO_PUBLIC_SUPABASE_URL',
  'EXPO_PUBLIC_SUPABASE_ANON_KEY',
  'EXPO_PUBLIC_POSTHOG_API_KEY',
];

export const missingAppEnvVars = (envVars) =>
  REQUIRED_APP_ENV_VARS.filter((name) => !envVars[name]);

export const maskCommands = (values) =>
  values
    .flatMap((value) => String(value).split(/\r?\n/))
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => `::add-mask::${line}\n`)
    .join('');
