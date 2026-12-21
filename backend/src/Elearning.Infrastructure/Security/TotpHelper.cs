using System.Buffers.Binary;
using System.Security.Cryptography;
using System.Text;

namespace Elearning.Infrastructure.Security;

/// <summary>
/// Pure .NET implementation of RFC 6238 TOTP (Google/Microsoft Authenticator compatible),
/// Base32 encoding/decoding, AES-256-GCM secret encryption, and SHA-256 recovery codes.
/// Zero external package dependencies.
/// </summary>
public static class TotpHelper
{
    private const string Base32Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    private const int DefaultPeriodSeconds = 30;
    private const int DefaultDigits = 6;
    private const string EncryptedPrefix = "v1:";

    public static string GenerateBase32Secret(int numBytes = 20)
    {
        var bytes = RandomNumberGenerator.GetBytes(numBytes);
        return Base32Encode(bytes);
    }

    public static string BuildOtpAuthUri(string issuer, string accountEmail, string base32Secret)
    {
        var encodedIssuer = Uri.EscapeDataString(issuer);
        var encodedAccount = Uri.EscapeDataString(accountEmail);
        var encodedSecret = Uri.EscapeDataString(base32Secret);
        return $"otpauth://totp/{encodedIssuer}:{encodedAccount}?secret={encodedSecret}&issuer={encodedIssuer}&algorithm=SHA1&digits={DefaultDigits}&period={DefaultPeriodSeconds}";
    }

    public static bool VerifyTotpCode(string base32Secret, string? rawCode, int allowedDriftSteps = 1, DateTimeOffset? utcNow = null)
        => VerifyTotpCode(base32Secret, rawCode, out _, allowedDriftSteps, utcNow);

    public static bool VerifyTotpCode(string base32Secret, string? rawCode, out long matchedTimeStep, int allowedDriftSteps = 1, DateTimeOffset? utcNow = null)
    {
        matchedTimeStep = 0;
        if (string.IsNullOrWhiteSpace(base32Secret) || string.IsNullOrWhiteSpace(rawCode))
            return false;

        var normalizedCode = new string(rawCode.Where(char.IsDigit).ToArray());
        if (normalizedCode.Length != DefaultDigits)
            return false;

        byte[] keyBytes;
        try
        {
            keyBytes = Base32Decode(base32Secret);
        }
        catch
        {
            return false;
        }

        var nowUnix = (utcNow ?? DateTimeOffset.UtcNow).ToUnixTimeSeconds();
        var currentStep = nowUnix / DefaultPeriodSeconds;
        var candidateBytes = Encoding.ASCII.GetBytes(normalizedCode);

        var matched = false;
        for (var offset = -allowedDriftSteps; offset <= allowedDriftSteps; offset++)
        {
            var step = currentStep + offset;
            var expected = ComputeTotp(keyBytes, step);
            var expectedBytes = Encoding.ASCII.GetBytes(expected);
            if (CryptographicOperations.FixedTimeEquals(candidateBytes, expectedBytes))
            {
                matched = true;
                matchedTimeStep = step;
            }
        }

        return matched;
    }

    public static string ComputeTotp(byte[] secretKey, long timeStep)
    {
        Span<byte> counter = stackalloc byte[8];
        BinaryPrimitives.WriteInt64BigEndian(counter, timeStep);

        Span<byte> hash = stackalloc byte[20];
        HMACSHA1.HashData(secretKey, counter, hash);

        var offset = hash[^1] & 0x0F;
        var binaryCode =
            ((hash[offset] & 0x7F) << 24) |
            ((hash[offset + 1] & 0xFF) << 16) |
            ((hash[offset + 2] & 0xFF) << 8) |
            (hash[offset + 3] & 0xFF);

        var otp = binaryCode % 1_000_000;
        return otp.ToString("D6");
    }

    public static string EncryptSecret(string plainSecret, string masterSecret)
    {
        var key = DeriveEncryptionKey(masterSecret);
        var nonce = RandomNumberGenerator.GetBytes(12);
        var plainBytes = Encoding.UTF8.GetBytes(plainSecret);
        var cipherBytes = new byte[plainBytes.Length];
        var tag = new byte[16];

        using var aes = new AesGcm(key, tag.Length);
        aes.Encrypt(nonce, plainBytes, cipherBytes, tag);

        var combined = new byte[nonce.Length + tag.Length + cipherBytes.Length];
        Buffer.BlockCopy(nonce, 0, combined, 0, nonce.Length);
        Buffer.BlockCopy(tag, 0, combined, nonce.Length, tag.Length);
        Buffer.BlockCopy(cipherBytes, 0, combined, nonce.Length + tag.Length, cipherBytes.Length);
        return EncryptedPrefix + Convert.ToBase64String(combined);
    }

    public static string DecryptSecret(string encryptedPayload, string masterSecret)
    {
        if (string.IsNullOrWhiteSpace(encryptedPayload) || !encryptedPayload.StartsWith(EncryptedPrefix, StringComparison.Ordinal))
            throw new InvalidOperationException("Invalid encrypted 2FA secret format.");

        var key = DeriveEncryptionKey(masterSecret);
        var combined = Convert.FromBase64String(encryptedPayload[EncryptedPrefix.Length..]);
        if (combined.Length < 28)
            throw new InvalidOperationException("Corrupted encrypted 2FA secret.");

        var nonce = combined.AsSpan(0, 12);
        var tag = combined.AsSpan(12, 16);
        var cipherBytes = combined.AsSpan(28);
        var plainBytes = new byte[cipherBytes.Length];

        using var aes = new AesGcm(key, tag.Length);
        aes.Decrypt(nonce, cipherBytes, tag, plainBytes);
        return Encoding.UTF8.GetString(plainBytes);
    }

    public static (List<string> PlainCodes, List<string> HashedCodes) GenerateRecoveryCodes(int count = 8)
    {
        const string chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Ambiguity-free alphabet
        var plainCodes = new List<string>(count);
        var hashedCodes = new List<string>(count);

        for (var i = 0; i < count; i++)
        {
            var sb = new StringBuilder(9);
            var randomBytes = RandomNumberGenerator.GetBytes(8);
            for (var j = 0; j < 8; j++)
            {
                if (j == 4) sb.Append('-');
                sb.Append(chars[randomBytes[j] % chars.Length]);
            }
            var plain = sb.ToString();
            plainCodes.Add(plain);
            hashedCodes.Add(HashRecoveryCode(plain));
        }

        return (plainCodes, hashedCodes);
    }

    public static string HashRecoveryCode(string rawCode)
    {
        var normalized = new string((rawCode ?? string.Empty)
            .ToUpperInvariant()
            .Where(char.IsLetterOrDigit)
            .ToArray());
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes($"unarai-2fa-rc:{normalized}"));
        return Convert.ToHexString(hash).ToLowerInvariant();
    }

    private static byte[] DeriveEncryptionKey(string masterSecret)
    {
        return SHA256.HashData(Encoding.UTF8.GetBytes($"unarai-totp-aes-v1:{masterSecret}"));
    }

    private static string Base32Encode(byte[] data)
    {
        if (data.Length == 0) return string.Empty;
        var output = new StringBuilder((data.Length * 8 + 4) / 5);
        int buffer = data[0];
        int next = 1;
        int bitsLeft = 8;

        while (bitsLeft > 0 || next < data.Length)
        {
            if (bitsLeft < 5)
            {
                if (next < data.Length)
                {
                    buffer <<= 8;
                    buffer |= data[next++] & 0xFF;
                    bitsLeft += 8;
                }
                else
                {
                    int pad = 5 - bitsLeft;
                    buffer <<= pad;
                    bitsLeft += pad;
                }
            }

            int index = (buffer >> (bitsLeft - 5)) & 0x1F;
            bitsLeft -= 5;
            output.Append(Base32Alphabet[index]);
        }

        return output.ToString();
    }

    public static byte[] Base32Decode(string base32)
    {
        var cleaned = base32.Trim().TrimEnd('=').Replace(" ", string.Empty).Replace("-", string.Empty).ToUpperInvariant();
        if (cleaned.Length == 0) return Array.Empty<byte>();

        var result = new List<byte>(cleaned.Length * 5 / 8);
        int buffer = 0;
        int bitsLeft = 0;

        foreach (var ch in cleaned)
        {
            var val = Base32Alphabet.IndexOf(ch);
            if (val < 0)
                throw new FormatException("Invalid Base32 character.");

            buffer = (buffer << 5) | val;
            bitsLeft += 5;

            if (bitsLeft >= 8)
            {
                result.Add((byte)((buffer >> (bitsLeft - 8)) & 0xFF));
                bitsLeft -= 8;
            }
        }

        return result.ToArray();
    }
}
