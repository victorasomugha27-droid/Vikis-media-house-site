# Vikis Media House

African and global newsroom, sports, technology and media platform.

## Website
The site/ folder is a snapshot of the public website at https://vikis-media-house-2cf.pages.dev/ on 1 January 2027. Some requests still point to live services.

## Cloudflare Workers
The workers/ folder contains sanitized source snapshots of the news API, sports API, membership API, site gateway, media enricher and news preview. The preview includes editorial and sports preview routes.

These snapshots do not automatically deploy. Cloudflare bindings, database contents, secrets, routes, schedules and account settings are not included. Configure them separately in Cloudflare before deployment. The news Workers expect EDITOR_EMAIL for the editor identity check. The media enricher expects a secret ENRICH_TOKEN sent in the Authorization header. These changes require matching configuration and callers before deployment. Never commit secret values.

## Updates
This branch is a source snapshot. Changes in Cloudflare and GitHub do not synchronize automatically. Review changes and deploy through a configured pipeline or Wrangler.
