<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep translations in the shared flat-key dictionaries and switch font tokens through the document language attribute; this preserves independent language/currency state and unchanged English typography.
- The AI assistant may only use facts from src/config/assistant-knowledge.ts (prices imported from src/data/pricing.ts); replies are server-checked for unapproved prices so it cannot drift from the published menu.
- Assistant leads go only to the WEBHOOK_URL server secret as form-encoded fields; conversations are never stored.
