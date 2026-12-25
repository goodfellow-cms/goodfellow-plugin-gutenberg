# Working on the Gutenberg plugin

- **Front-end changes:** check every change to the HTML, CSS, or browser code in `src/` against Google's `modern-web-guidance` skill, before writing it
  and again before pushing.
  - With the skill, use it. `npx modern-web-guidance@latest install` installs it for most agents. In Claude Code, run
    `claude plugin marketplace add GoogleChrome/modern-web-guidance`, then
    `claude plugin install modern-web-guidance@googlechrome`.
  - Without it, run `npx -y modern-web-guidance@latest search "<what you're making>"`, then
    `npx -y modern-web-guidance@latest retrieve "<id>"`, and read the guide. Where a guide's feature isn't Baseline
    Widely available, follow the fallback it gives.
  - Say in the pull request which part of a guide a change leaves out, and why.
- **Checks and releases** are in [README.md](README.md): run the checks before pushing, and add a changeset for any
  change to what's published.
