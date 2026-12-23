Dusk is a small survivors game for the Mac. You move, your weapons fire on their own, and the crowd keeps growing. Last ten minutes, then kill the Warden.

WASD or arrows to move. 1, 2, 3 or click to pick an upgrade. P or Esc to pause.

Pick a hero with 1, 2 or 3: Mage, Knight or Witch, each with their own first weapon. Kills earn coins, and coins buy upgrades you keep (4 to 7 on the title screen). M turns the music off.

Hearts heal, magnets pull in every gem, bombs clear the screen. Big red brutes drop chests.

Get a weapon to level 5 and own its partner (shown on the card) and it can evolve.

    xcodegen && xcodebuild -scheme Dusk -configuration Release -derivedDataPath build build
    ditto build/Build/Products/Release/Dusk.app /Applications/Dusk.app && open /Applications/Dusk.app

Self-check, no window: `build/Build/Products/Release/Dusk.app/Contents/MacOS/Dusk --check`

Videos: `Dusk --film out.mp4 trailer` or `Dusk --film out.mp4` has the bot play a winning run and render it with ffmpeg.
