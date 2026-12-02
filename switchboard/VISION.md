# Switchboard

**One world. One party. Every game.**

You and your friends load into one shared city. Walk the crew into the HOOPS portal and you're in a 2K-style game. Walk out and into GRIDIRON and you're running a Madden-style drive. Next door, WARZONE is a squad shooter. You keep the same crew, the same wallet and the same controls the whole time, with no lobby screens and no separate launchers.

It's Ready Player One's OASIS, or a GTA city where every building is a different game.

## The core idea: think like Linux

Linux has a **kernel** (the part that never changes) and **programs** you install on top. Switchboard works the same way:

```
            ┌───────────────────────────────────────────────┐
            │                    KERNEL                     │
            │  party · wallet · input · camera · world map  │
            └───────▲───────────▲───────────▲───────────▲───┘
                    │           │           │           │
               ┌────┴───┐  ┌────┴────┐ ┌────┴────┐ ┌────┴────┐
               │ HOOPS  │  │GRIDIRON │ │ WARZONE │ │  + ANY  │
               │ (2K)   │  │(Madden) │ │  (COD)  │ │  GAME   │
               └────────┘  └─────────┘ └─────────┘ └─────────┘
                           cartridges (plug-ins)
```

Every game is a **cartridge** that agrees to one small contract:

| Step | What the game does |
|---|---|
| `enter(ctx)` | Receives your party and profile from the kernel |
| `update(dt)` | Runs its rules, reading the shared `input` |
| `draw(g)` | Draws its world |
| `ctx.finish({score, coins, summary})` | Hands results back; kernel pays the wallet and returns you to the plaza |

Call `OS.register(...)` with a new cartridge and a new portal appears in the plaza automatically. That's where the "endless possibilities" come from: the world grows by adding plug-ins, and nobody has to rebuild the world itself.

## What's in the prototype (`index.html`)

- **The Plaza**: the hub world. Your crew (YOU, DRE, MIA, KAI) follows you around.
- **HOOPS**: a shot-meter shootout. Release in the green; behind the arc is worth 3; a defender contests you.
- **GRIDIRON**: you're the ball carrier, your crew blocks, and you get 4 downs to score. A = spin move.
- **WARZONE**: squad survival with auto-aim, cover and waves. Your crew fights beside you.
- **THE FORGE**: describe any game in a sentence. Claude writes it as a cartridge, the city runs it through a test chamber, offers a one-tap repair if it crashes, then builds it as a new portal.
- **Creator District**: a ring road around the plaza where every forged game gets a building, with empty lots waiting for the next one. Ships with LAVA FLOOR as the first forged example.
- **Live world**: everyone who has the page open shows up in the plaza with their real name. Friends inside a game orbit that game's portal ("2 PLAYING NOW"), and A sends an emote bubble.
- **Shared wallet**: coins from every game go to one balance that follows your account.

Controls: WASD/arrows + Space on keyboard. On a phone, the left thumb steers and the right thumb is the A button.

### How forged games stay safe

A forged game runs inside a sealed Web Worker. The kernel sends it controls and gets back finished frames, nothing more. The worker can't see the page, reach the network, or touch anyone's account, so a broken or hostile cartridge can only break itself. That's the "Linux protects the kernel from programs" idea, already working.

## Next chapter: the residents (a reality show)

DRE, MIA and KAI stop being bots and become Claude agents who live in the city full time, like the Sims or the "Generative Agents" research town, with a camera crew following them.

- **Each resident has a life**: a memory, goals ("go pro at HOOPS"), beliefs, rivalries, friendships and crushes, all stored and evolving.
- **They play the city**: they enter real portals, post real scores, forge their own games and react to yours.
- **Every day becomes an episode**: Claude turns the day's events into short vertical "reels" (a confessional, a rivalry moment, a cliffhanger) in an in-world feed you scroll like Instagram.
- **You're part of the cast**: when you beat MIA at HOOPS, it changes her storyline.
- **Later**: export reels as real video files, then a real Instagram account (that step needs Meta's API and an account set up by you).

## Roadmap: from prototype to a real metaverse

1. **Real multiplayer.** Put the kernel on a server (WebSockets / an authoritative game server) so the four party members are four real people.
2. **3D.** Swap the 2D canvas for a 3D engine (Three.js in the browser, or Unreal/Unity/Godot natively). The kernel/cartridge contract stays the same.
3. **Persistent identity.** Accounts, avatars, cosmetics and one inventory that carries between every game.
4. **Creator SDK.** Publish the cartridge contract so outside developers can ship games into the world, the way Roblox and Fortnite Creative do.
5. **Sandboxing.** Run third-party cartridges isolated (WebAssembly / separate processes) so one bad game can't break the world, just like Linux protects the kernel from programs.

## Who's already circling this idea

- **Fortnite (UEFN)**: one launcher with Battle Royale, LEGO, racing and creator islands.
- **Roblox**: millions of user-made games under one account and one currency.
- **Rec Room / VRChat**: social hubs where you walk between game rooms.

None of them has licensed AAA sports + shooters running side by side in one shared city yet. That's the opening.
