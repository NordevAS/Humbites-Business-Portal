# Humbites Git workflow

Use these rules for every Humbites repository in this workspace, including when
an AI tool suggests a default branch prefix.

## Required branch names

Use `Type/short-description` with the exact capitalization below. Write the
description in lowercase English with hyphens between words. Do not prepend
`codex/` or another tool name.

- `Feature/edit-own-business` for new functionality
- `Fix/phone-validation` for bug fixes
- `Improvement/compact-menu` for improvements to existing behavior
- `Refactor/booking-service` for internal restructuring
- `Docs/branch-rules` for documentation
- `Test/business-access` for test-only changes
- `Chore/update-dependencies` for maintenance
- `Hotfix/restore-checkout` for urgent production fixes

Use the same branch name across repositories for the same task. Before editing,
check the working tree, remote main and relevant pull requests. Preserve unrelated
local changes. Start each new task on a fresh branch from the latest origin/main.
Keep dependent work separate and document any prerequisite pull request.
Never commit directly to main. Run relevant checks and review the diff before
pushing. Open a pull request and leave merging to the maintainer unless requested.

## Storybook for Dashboard and FED

Use [Humbites Storybook](https://github.com/NordevAS/Humbites-design-system)
as the style guide for all Dashboard and FED UI work. Check the relevant
colors, typography, components and page stories before editing.
Run `npm ci` and `npm run storybook` in the design system repository.

Once a page design is approved and complete, add any missing page to Storybook
under `Dashboard/Sider` or `FED/Sider`. Update existing stories when the approved
design changes. Include relevant states with fictional data, check mobile and
desktop layouts, and run `npm run build-storybook`. Link related pull requests.
