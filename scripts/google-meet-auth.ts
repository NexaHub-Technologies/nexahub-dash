/* Connects the Google account that hosts live classes, once. It prints the
   refresh token the server keeps as GOOGLE_MEET_REFRESH_TOKEN.

   Before running it, in Google Cloud for the project that will own the app:
     1. enable the Google Meet REST API
     2. set up the OAuth consent screen with the scope
        https://www.googleapis.com/auth/meetings.space.created
     3. create an OAuth client of type "Desktop app"
   then:

     GOOGLE_MEET_CLIENT_ID=... GOOGLE_MEET_CLIENT_SECRET=... bun scripts/google-meet-auth.ts

   It opens nothing itself: follow the link it prints, sign in as the host
   account (the one meetings should belong to) and allow access. Google sends
   the browser back to this script on 127.0.0.1, which swaps the code for the
   token. */
import { createServer } from "node:http";
import { OAuth2Client } from "google-auth-library";

const clientId = process.env.GOOGLE_MEET_CLIENT_ID;
const clientSecret = process.env.GOOGLE_MEET_CLIENT_SECRET;
if (!clientId || !clientSecret) {
	throw new Error("Set GOOGLE_MEET_CLIENT_ID and GOOGLE_MEET_CLIENT_SECRET");
}

const PORT = Number(process.env.PORT ?? 53682);
const redirectUri = `http://127.0.0.1:${PORT}/callback`;
const client = new OAuth2Client({ clientId, clientSecret, redirectUri });
const state = crypto.randomUUID();

const url = client.generateAuthUrl({
	access_type: "offline",
	// always ask, so Google hands out a refresh token even if granted before
	prompt: "consent",
	scope: ["https://www.googleapis.com/auth/meetings.space.created"],
	state,
});

const server = createServer(async (req, res) => {
	const u = new URL(req.url ?? "/", redirectUri);
	if (u.pathname !== "/callback") {
		res.writeHead(404).end();
		return;
	}
	const code = u.searchParams.get("code");
	if (u.searchParams.get("state") !== state || !code) {
		res.writeHead(400).end("That sign-in didn't come from this script.");
		return;
	}
	try {
		const { tokens } = await client.getToken(code);
		if (!tokens.refresh_token) {
			throw new Error(
				"Google sent no refresh token. Remove the app's access at https://myaccount.google.com/permissions and run this again.",
			);
		}
		res.end("Connected. You can close this tab and go back to the terminal.");
		console.log("\nAdd this to the server's environment:\n");
		console.log(`GOOGLE_MEET_REFRESH_TOKEN=${tokens.refresh_token}\n`);
	} catch (e) {
		res.writeHead(500).end("Couldn't finish connecting; see the terminal.");
		console.error(e);
		process.exitCode = 1;
	} finally {
		server.close();
	}
});

server.listen(PORT, "127.0.0.1", () => {
	console.log("Open this link and sign in as the account that hosts classes:\n");
	console.log(url);
});
