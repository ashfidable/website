import { lazy, Suspense } from "react";
import { useSettings } from "@/providers/settings-provider";

const Snowfall = lazy(() => import("./terminal/snowfall"));

// Keep each drawing in one text node: detail adds characters, not DOM elements.
const ghost = String.raw`          .-"""""-.
        .'  .   .  '.
       /   .     .   \
      /  .         .  \
     |    .--. .--.    |
     |   / oo | oo \   |
     |   \____|____/   |
     |        __       |
     |       /  \      |
    /|       \__/      |\
   / |  .          .   | \
  /  |   :        :    |  \
 / . |   :   .    :    | . \
| /| |   :   :    :    | |\ |
|/ | |   :   :    :    | | \|
   | /\  :   :    :   /\|
   |/  \    /\    /\ /  '
   '    \__/  \__/  '`;

const bat = String.raw`    /\                           /\
   /  '.         /\ /\         .'  \
  /     '-.     /  V  \     .-'     \
 /   .     '-._| o   o |_.-'     .   \
/  .'  .       \  ^  /       .  '.  \
| /   /  .      |\_/|      .  \   \ |
|/   /  / '.    |   |    .' \  \   \|
'   /  /    '. /|   |\ .'    \  \   '
   |  /       / |   | \       \  |
   | /\     .'  |   |  '.     /\ |
   |/  \  .'    /   \    '.  /  \|
        \/\    / /^\ \    /\/
           \  /\/   \/\  /
            \/         \/`;

const pumpkin = String.raw`               ___
              / .'
             / /   _
         ___/ /__.' )
      .-'   \|   '-'
    .'   .   |   .   '.
   /    /    |    \    \
  /    /     |     \    \
 ;    ;  /\     /\  ;    ;
 |    | /##\   /##\ |    |
 |    |             |    |
 |    |     /\      |    |
 ;    ;     \/      ;    ;
  \   \  \_      _/ /   /
   \   \  | |__| | /   /
    '.  '.\______/.  .'
      '-._   |   _.-'
          '-----'`;

const fir = String.raw`               .
             __/ \__
             \     /
             /_' '_\
              / o \
             /  .  \
            / *   . \
           /_.  o  __\
             /    *\
            / o  .  \
           /  .   *  \
          /  *   o  . \
         /__ .   *  ___\
           /  o    . \
          /  .   *    \
         /  *   .   o  \
        /  .  o    *  . \
       /  o  .   *   o   \
      /____ .  o   . _____\
               | |
           .---| |---.
           |  _|_|_  |
           '---------'`;
/** Just the decorations, laid over the tree so each colour can twinkle on its own. */
const only = (mark: string) => fir.replace(/[^\n]/g, (char) => (char === mark ? char : " "));

const snowman = String.raw`           _______
          |       |
          |_______|
         _|#######|_
        '-----------'
          / o   o \
         |    >    |
          \  '-'  /
    \ /   #########   \ /
     \__.'  \#\   '.__/
       /     \#\    \
      |    o  '#'    |
      |              |
      |    o         |
       \            /
     .-'\   o     /'-.
    /    '-.___.-'    \
   |                   |
    \                 /
     '-._         _.-'
         '-------'`;

const present = String.raw`       .--.   .--.
      (    \ /    )
       '-.__Y__.-'
   .--------#--------.
   |        #        |
   '--------#--------'
    |       #       |
    |       #       |
    |#######+#######|
    |       #       |
    |       #       |
    |       #       |
    '-------#-------'`;

const flake = String.raw`        \  |  /
      '. \ | / .'
    .   '.\|/.'   .
     \    '|'    /
  ----*----+----*----
     /    .|.    \
    '   .'/|\'.   '
      .' / | \ '.
        /  |  \ `;

/** `data-season` is set before the first paint, and CSS shows the art that goes with it. */
export function SeasonBackground() {
  const { season, interface: mode } = useSettings();
  return (
    <div className="season-background" aria-hidden="true">
      <div className="season-halloween">
        <pre className="season-friend halloween-ghost-one">{ghost}</pre>
        <pre className="season-friend halloween-bat-one">{bat}</pre>
        <pre className="season-friend halloween-ghost-two">{ghost}</pre>
        <pre className="season-friend halloween-bat-two">{bat}</pre>
        <pre className="season-friend halloween-pumpkin">{pumpkin}</pre>
      </div>
      <div className="season-christmas">
        {season === "christmas" && mode === "terminal" && (
          <Suspense fallback={null}>
            <Snowfall />
          </Suspense>
        )}
        <pre className="season-friend christmas-flake-one">{flake}</pre>
        <pre className="season-friend christmas-flake-two">{flake}</pre>
        <pre className="season-friend christmas-snowman">{snowman}</pre>
        <pre className="season-friend christmas-present">{present}</pre>
        <div className="season-friend christmas-fir">
          <pre>{fir.replace(/[o*]/g, " ")}</pre>
          <pre className="christmas-red">{only("o")}</pre>
          <pre className="christmas-gold">{only("*")}</pre>
        </div>
      </div>
    </div>
  );
}
