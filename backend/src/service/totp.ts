import crypto from 'node:crypto';
import { generateSecret, generateURI, verify } from 'otplib';

// Codes of authenticator apps (Google Authenticator, Authy, 1Password...), made by otplib
// with the settings every app supports: SHA-1, 6 digits, a new code every 30 seconds.

export function generateTotpSecret(){
    return generateSecret();
}

/**
 * Returns the 30-second step of the code, or null when the code is wrong or its step is not
 * after lastStep: a code works only once. The codes just before and after are accepted too,
 * for clocks a little off.
 */
export async function matchTotpCode(secret: string, code: string, lastStep: number | null = null){
    if (!/^\d{6}$/.test(code))
        return null;
    const result = await verify({
        secret,
        token: code,
        epochTolerance: 30,
        ...(lastStep !== null ? { afterTimeStep: lastStep } : {}),
    });
    return result.valid && 'timeStep' in result ? result.timeStep : null;
}

// Link that authenticator apps read from the QR code
export function totpUri(secret: string, accountName: string){
    return generateURI({ issuer: 'Peerly', label: accountName, secret });
}

// 6-digit code sent by email
export function generateEmailCode(){
    return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
}
