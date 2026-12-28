# Supabase boundary

The SQL migration establishes the first data boundary only. This PR does not connect a project URL or a service-role key. Never put a service-role key in `web/` or in Git.

Before online gameplay, implement authenticated Edge Functions/transactional RPCs for resource claims, inventory and bank transfer, brick placement/replacement, family creation, chat, and reports. Client-side values are previews and must not be trusted for coins, resource probability, XP, rank, plot ownership, or moderation.

The SQL policy is intentionally restrictive: clients can read public world data and their own player data, while writes are reserved for server-side functions.
