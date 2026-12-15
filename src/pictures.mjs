// The demonstration uses original illustrations. Only these constants are displayed.
export const lighthouse = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 236">
 <path fill="#91d2cf" d="M0 0h360v236H0z"/>
 <circle cx="263" cy="76" r="43" fill="#ffeca9"/>
 <path fill="#f9f3df" d="M8 60h40a18 18 0 0 1 28-15 15 15 0 0 1 25 7h9a8 8 0 0 1 8 8H8ZM248 113h40a12 12 0 0 1 17-9 17 17 0 0 1 28 6h17v3z"/>
 <path fill="none" stroke="#153a3c" stroke-linecap="round" stroke-width="3" d="M46 95q7-3 13 4 5-8 12-9M71 79q5-2 10 3 3-6 8-7"/>
 <path fill="#418d8e" d="M0 147h360v89H0z"/>
 <path fill="#075762" d="M0 170 36 150l46 11 57-15 42 23 42 11 28 13 44-8 65 11v40H0z"/>
 <path fill="#fff5da" d="m127 152 13-90h28l13 90zM140 39h28v23h-28z"/>
 <path fill="#d64d32" d="m136 89 34-13 3 21-41 15zM129 131l46-17 4 24-48 17-4-3zM134 40l20-17 21 17z"/>
 <path fill="#143537" d="M131 60h46v6h-46zM136 39h37v5h-37zM146 46h4v11h-4zM158 46h4v11h-4zM152 15h4v11h-4zM151 76h6v11h-6zM151 106h6v10h-6z"/>
 <path fill="#bfdfd4" d="M0 173h360v10H0z"/>
 <path fill="#15383d" d="M0 158 42 129l55 11 59-2 44 13 35 23 31 4 6 8 40 20 48 4v26H0z"/>
 <path fill="#458979" d="m0 150 42-21 56 10 64-5 43 19 7 10-62-14-31 10-51-13-45 20L0 164z"/>
 <path fill="#075762" d="m86 236 24-36 68-29 51 22 24 25z"/>
 <path stroke="#ffefc2" stroke-width="3.5" d="M242 160h37m12 10h50m-99-17h71m-31 35h18"/>
</svg>`;
export const bridge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 236">
 <path fill="#f4bd7d" d="M0 0h360v236H0z"/>
 <circle cx="123" cy="71" r="45" fill="#ffefaf"/>
 <path fill="#f9dea6" d="M0 74h89c1-10 10-15 20-12 3-14 23-14 29 0 10-4 25 2 28 12H0Zm226-22h28c4-11 16-11 22-3 6-10 19-7 22 3h62v5H226z"/>
 <path fill="#cb7650" d="m0 48 51 46 21-5 27 13 40 10 80-51 40 14 57-32 44-4v197H0z"/>
 <path fill="#944d3d" d="m0 128 35-17 58-2 54 29 66-39 86-26 61 16v147H0z"/>
 <path fill="#f5b576" d="M129 236q133-40 61-63-33-12 32-30-49 21-30 24 115 20 31 69z"/>
 <path fill="#ed6b40" d="M0 91h360v59h-48a58 58 0 0 0-113 0h-38a58 58 0 0 0-113 0H0z"/>
 <path fill="#74382b" d="M0 103h360v67h-43a59 59 0 0 0-118-1v21l-32 3v-27a59 59 0 0 0-118 6H0z"/>
 <path fill="#bc4c32" d="M0 95h360v78h-55a59 59 0 0 0-117-12v32h-21l-12-10v-21a59 59 0 0 0-117 0H0z"/>
 <path fill="#203f3a" d="M0 108h18l9 11 35 28 32 6 21 45 39 38H0zM360 114l-36 23-10 20-22 10-28 69h96z"/>
 <path fill="none" stroke="#653c34" stroke-width="4" d="M0 92h360M0 84h360M11 85v9m18-9v9m18-9v9m18-9v9m18-9v9m18-9v9m18-9v9m18-9v9m18-9v9m18-9v9m18-9v9m18-9v9m18-9v9m18-9v9m18-9v9m18-9v9m18-9v9m18-9v9m18-9v9m18-9v9"/>
 <path fill="#163735" d="M0 143l35 31 26 3 9 31 53 28H0zM360 177l-25 16-11 25-45 18h81z"/>
 <path fill="none" stroke="#73382c" stroke-linecap="round" stroke-width="3" d="M204 41q7-3 13 4 5-8 12-9M228 30q5-2 10 3 3-6 8-7"/>
</svg>`;
export function example(which = "swap") {
  const a = "coast/cover.svg",
    b = "valley/cover.svg",
    x = "pictures/harbor.svg",
    y = "pictures/valley.svg";
  function notes(left, right) {
    return {
      "01-lighthouse.md": "# Saturday at the lighthouse\n\n![View from the sea](" + left + ")\n",
      "02-bridge.md": "# Sunday in the valley\n\n![Afternoon light](" + right + ")\n",
    };
  }
  const prior = { ...notes(a, b), [a]: lighthouse, [b]: bridge };
  const samples = {
    swap: { ...notes(b, a), [a]: lighthouse, [b]: bridge },
    move: { ...notes(x, y), [x]: lighthouse, [y]: bridge },
    missing: { ...notes(a, b), [x]: lighthouse, [b]: bridge },
    copy: prior,
  };
  return { prior, current: samples[which] };
}
