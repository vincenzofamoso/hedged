# HEDGED domain and rebrand

Canonical URL: https://hedged.cash/ (www redirects to apex).

- Registrar: Hostinger. Cloudflare nameservers: javon.ns.cloudflare.com and liv.ns.cloudflare.com.
- Proxy both apex A and www CNAME. Original DNS consisted only of an apex parking A and www CNAME; there were no mail or verification records.
- Protected before/after records live outside Git in `/home/ops/domain-backups/hedged.cash-20261129/`.
- Origin Nginx configuration: `deploy/nginx-hedged.conf`. Root requests map to the existing loopback service's `/equic/` path, preserving query parameters. Relative frontend URLs work at either origin.
- Keep the existing `equity-carry` luma-deploy project/service and its health endpoint. App releases still deploy only through `sudo luma-deploy deploy equity-carry <pushed-sha>`.
- TLS: Let's Encrypt webroot at `/var/www/letsencrypt`, certificate `hedged.cash` covering apex and www, certbot timer and the Nginx reload hook in `deploy/hedged-cert-renewal.sh`. The challenge path is served over HTTP and HTTPS so Cloudflare HTTPS redirection does not break renewal. Cloudflare should use strict TLS after certificate issuance.
- DNS rollback: the backed-up Hostinger records are only parking records. Retain the Cloudflare zone and the working old app URL if certificate issuance or delegation is delayed; never disable Cloudflare proxy to work around an error.

## Compatibility

UI branding and the planned access-token label are HEDGED. No token has been deployed or activated. Internal repository/service names, browser storage keys, backup version and the `EquityCarry` temporary Hyperliquid authorization name are retained to avoid invalidating existing data or permissions. The original `/equic/` app remains accessible; do not force-redirect it because browser-local data cannot follow a domain redirect.

The new domain includes instructions for exporting/importing paper positions and reconciling pending trades at the old origin. No cross-origin messaging or silent transfer of private browser data is used.
