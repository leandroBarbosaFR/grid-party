# Grid Party

**One television. Eight drivers. Everyone’s phone is the controller.**

A complete local multiplayer arcade racer, built for a smart TV and iPhones. No subscription, account, external game service or paid hosting. The laptop is the game server. Once dependencies are installed, the game uses only your local network.

## Start in five minutes

You need a Mac, Windows or Linux computer with **Node.js 20 or newer** (Node.js 24 LTS recommended), a shared Wi-Fi network, a TV and one phone per human driver.

1. Download this repository using **Code → Download ZIP** and extract it, or clone it.
2. Open a terminal in the extracted `grid-party` directory:

   ```sh
   npm ci
   npm start
   ```

3. On the laptop, open **http://localhost:3000**. This is the host control panel.
4. Click **Setup**. Open the displayed TV address, such as `http://192.168.1.20:3000/display`, in the **smart TV’s browser**. The real address comes from your laptop; do not copy this example.
5. Connect the iPhones to the **same Wi-Fi**, scan the QR code on the TV with Camera and open the link in Safari. Each driver must enter a name (names are unique and shown above their car on the TV), then tap **Ready**. On the laptop, click **Start race**.

The laptop must remain running and awake throughout the event. Your TV and iPhones cannot run the Node.js game server by themselves. The host controls are available on the laptop; the TV is a separate display.

**HDMI option:** plug the laptop into the TV, open `/display` in a second browser window and move it to the TV. Keep the host panel on the laptop. This is recommended if the smart TV browser is slow or old. Use the laptop’s LAN address for the phone QR code, even when the TV is connected by HDMI.

### Double-click launchers

- **Mac:** `START-MAC.command`. If macOS reports a permission problem, run `chmod +x START-MAC.command` in Terminal, or use the terminal instructions above.
- **Windows:** `START-WINDOWS.bat`. If the browser opens before the server is ready, refresh after the terminal shows the game address.

The launchers install missing dependencies on their first run, which requires an internet connection. Later runs work offline. Install Node.js once from [nodejs.org](https://nodejs.org/). Stop the game with **Ctrl+C** in its terminal.

## Play online (iPhones on any network)

Grid Party needs **one Node.js process that stays running with WebSockets**. Vercel, Netlify and other serverless hosts cannot run it: the page loads but stays on “Reconnecting…”, and the QR code shows an internal address. Use a host that runs a normal Node server, such as **Render**, Railway or Fly.io.

**Render (free plan):** in Render, choose **New → Blueprint** and select this repository. `render.yaml` sets everything up. Then:

1. Open **Environment** for the service and copy the generated `HOST_KEY`.
2. Host panel: `https://<your-app>.onrender.com/host?key=<HOST_KEY>`. The key is saved in that browser and removed from the address bar.
3. TV: `https://<your-app>.onrender.com/display`
4. iPhones scan the QR on the TV, **enter their name** and tap Ready. Wi-Fi or mobile data both work, and tilt steering works because the site is HTTPS.

The free plan sleeps after about 15 minutes without visitors; the first visit then takes up to a minute to wake it. Race history is not kept across restarts on the free plan.

**Other hosts:** set `PUBLIC_URL` to the public address (Railway and Fly.io are detected automatically) and `HOST_KEY` to a secret of your choice. Run a single instance: the race lives in memory. If `HOST_KEY` is not set, a key is generated on each start and printed in the logs.

## What’s included

- Up to **8 concurrent drivers**, including optional bots. Every driver enters a name, shown above their car on the TV.
- An arcade **3D road seen from behind**: the road comes toward the screen with bends, hills and roadside scenery.
- **Rocks and barriers** on the road. Hitting one slows you down and spins your car.
- **Knockout format:** the TV camera follows the leader. Fall too far behind and you drop off the bottom of the screen: you’re **out**.
- **Heat → Final:** everyone races to the finish line (1, 2 or 3 km). Drivers still on screen when the leader crosses the line qualify. If two or more qualify, they race a **final**; first across the line wins. Knocked-out drivers watch on the TV.
- **3 roads:** Marina Coast (easy), Sunset Dunes (medium, hills) and Neon Harbor (technical, night city).
- Boost button and green boost pads on the road, live standings, progress bar to the line, championship points.
- Portrait and landscape phone controls, multi-touch buttons, a danger meter that fills as you fall behind.
- Host-only start, pause, resume, end race, bot management and player removal.
- Reconnect to the same car by reopening the same Safari tab.
- Keyboard test driver and AI drivers, so you can try everything without eight phones.
- Event naming, multiple network address selection, full-screen mode and optional countdown sounds.
- The last **30 completed races** saved locally to `data/races.json`.
- Original procedural Canvas artwork. No remote images, fonts or asset downloads during play.

## Controls

| Action | iPhone | Keyboard test drive |
| --- | --- | --- |
| Accelerate | Automatic | Automatic |
| Steer around obstacles | Hold LEFT / RIGHT | A / D or left / right arrows |
| Brake (tight bends) | Hold BRAKE | S or down arrow |
| Boost | Hold BOOST | Space |

Tap **Test drive** in the host lobby to add a keyboard-controlled car and a few bots. Click **Start race** once all drivers are ready. Keyboard input only applies while the host tab is focused.

Boost consumes energy while held and recharges when released. Green pads on the road give a short burst of speed. Grass is slow, and bends push your car outward, so steer into them. Keep the phone’s browser in the foreground: a backgrounded or disconnected controller stops its car, and it will soon fall off the screen.

**Tilt steering is optional and requires a secure HTTPS origin plus permission on iPhone.**

## Running an event

1. Try the game with the actual TV, Wi-Fi and two iPhones before guests arrive.
2. Choose a short one-lap practice, then three-lap races.
3. Every human driver taps Ready. Bots are always ready.
4. New players join **between rounds**. Reconnecting existing players can reclaim their car during a race. After a heat, the host clicks **Start the final**.
5. After a race, click **Back to the paddock**. Points accumulate across rounds. Change circuits for the next round.
6. Points (**15, 12, 10, 8, 6, 4, 2, 1**) are awarded once a round is decided: after the final, or after the heat when only one driver survives or nobody is knocked out. Finalists rank above drivers knocked out in the heat. Races have a five-minute overall limit.
7. Reset championship points from Setup while in the lobby. This keeps the saved race history.

## Connection troubleshooting

- The iPhones, TV and laptop must be on the same network. **Guest / hotel / corporate Wi-Fi may isolate devices** even when they share a Wi-Fi name. Use a normal home router or a private event router with client isolation off.
- Allow Node.js through the laptop’s firewall on your private network. Do not expose this local game to the public internet or forward its port on your router.
- A phone’s `localhost` refers to that phone. The QR must contain the laptop’s **LAN IP address**, as shown in Setup.
- If you use Wi-Fi plus Ethernet or a VPN, choose the correct address in Setup. If the laptop IP changes, refresh the host page and rescan the new QR.
- A wired TV can use the same local network as the Wi-Fi phones. A TV without a suitable browser can use HDMI.
- Some older TV browsers do not support the JavaScript features needed by the game. If the loading screen remains or the animation is slow, use HDMI from a current laptop browser.
- If a player closes their page, reopen the exact link in the same Safari browser. Private browsing or cleared storage may lose the resume token. The host can remove the old player between races.
- If port 3000 is occupied: macOS / Linux `PORT=3001 npm start`; Windows Command Prompt `set PORT=3001` then `npm start`.
- If no network address appears, connect the laptop to Wi-Fi and restart the game.

## Development

```sh
npm ci
npm run check
npm test
npm start
```

The application deliberately has **no build step**. Node.js + Socket.IO host the game; browser ES modules and Canvas 2D render it. Keeping the runtime small makes local setup and offline operation simple.

| File | Responsibility |
| --- | --- |
| `server.mjs` | HTTP pages, QR generation, host access, room identity and Socket.IO connections |
| `game.mjs` | Authoritative 60 Hz simulation: road physics, obstacles, knock-outs, heat/final format, bots and scoring |
| `public/app.mjs` | Host, TV and phone interfaces, controls, reconnect and optional audio |
| `public/render.mjs` | Pseudo-3D road renderer (camera behind the leader), scenery, obstacles and cars |
| `public/shared/tracks.mjs` | Road courses (bends, hills), obstacle and boost-pad placement, shared constants |
| `public/style.css` | Responsive screen and multi-touch controller layouts |
| `test/` | Game rules, complete bot races, eight-controller network integration tests |

The server broadcasts snapshots at roughly 20 Hz. Browsers interpolate for smooth rendering. Input is validated and clamped by the server. Host credentials stay on the laptop; player resume tokens remain in that player’s browser. Local LAN traffic is HTTP, so this is intended for a trusted private network.

`npm run dev` enables a **development preview** mode that allows the host screen through a preview proxy. Use `npm start` for your real event. Do not publish the development server to the internet.

## Verification and limits

Automated tests cover full eight-bot races on all tracks, scoring, readiness, capacity, pause, stale inputs, recovery, race timeouts, track geometry, eight connected controllers, unauthorized host actions, reconnection and QR responses. Browser checks cover the host lobby, track display, joining, readiness, live controller and results flow.

The target is **8 players on one local network**. Testing with socket clients or a desktop browser does not establish performance on every iPhone, smart TV or venue network. Physical-device verification with your equipment is still needed. The Mac and Windows launchers are provided but have not been executed on those operating systems here.

No third-party telemetry or payment services are included. Display names and local results remain on the host laptop; clear `data/races.json` while the game is stopped to remove saved race history.
