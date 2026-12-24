# Chatbot setup with Claude

The parking chatbot uses Claude Sonnet 5.6 through the Anthropic API. Without an API key, it uses built-in replies.

## Set it up

1. Create an API key in the [Claude Console](https://platform.claude.com/settings/keys). API use is billed to your Console account.
2. Add the key to `server/.env`:

   ```
   ANTHROPIC_API_KEY=your_key
   ```

3. Check that it works:

   ```bash
   cd server
   npm run test:claude
   ```

4. Restart the server.

Never commit the key or use it in the client.

## Change the model

The default model is `claude-sonnet-5-6`. To use another one, add its ID to `server/.env`:

```
CLAUDE_MODEL=claude-opus-5-6
```

## How it works

- `server/routes/chatbot.js` gathers the user's data and live lot data, and `server/services/claudeService.js` sends them to Claude.
- What Claude receives can include the user's name, email, phone number, vehicles and citations.
- If Claude doesn't answer within 20 seconds or returns an error, the chatbot shows a built-in reply. The reason is in the server log.

## Troubleshooting

| Server log | Fix |
|---|---|
| `ANTHROPIC_API_KEY not found` | Add the key to `server/.env` and restart the server. |
| `Claude error: 401` | The key is wrong or was revoked. Create a new one. |
| `Claude error: 429` | You reached a rate limit. Wait, then try again. |
| `credit balance is too low` | Add credits in the Claude Console. |
