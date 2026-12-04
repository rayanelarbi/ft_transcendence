import crypto from 'node:crypto';

// The database only stores the SHA-256 of session, reset and confirmation tokens
export function hashToken(token: string)
{
    return crypto.createHash('sha256').update(token).digest('hex');
}
