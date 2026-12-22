// Outfits are SVG drawn in head coordinates: (0,0) is the head centre, up is negative.
// They live inside the head's group, so they follow every movement.
//
//   front(g)  drawn over the head        back(g)  drawn behind it
//   side(g)   drawn at each ear, replacing the bolts, centred on (0,0)
//   antenna   'show' (default), 'hide', or a number of units to raise it
//   turns     true if the shape should foreshorten as the head spins
//
// g = { top, width(y), lamp(x, y, r) }. `lamp` draws a light that glows and pulses
// like the antenna light, so hats that hide the antenna still show the state.
export const OUTFITS = {
  none: { label: 'None' },

  partyHat: {
    label: 'Party hat',
    antenna: 'hide',
    front: (g) => `
      <defs><clipPath id="${g.id}-cone"><path d="M0 -172 L46 -82 Q0 -66 -46 -82 Z"/></clipPath></defs>
      <path d="M0 -172 L46 -82 Q0 -66 -46 -82 Z" fill="#FF7A9C" stroke="#FF7A9C" stroke-width="5" stroke-linejoin="round"/>
      <g clip-path="url(#${g.id}-cone)">
        <path d="M-60 -92 Q0 -74 60 -100 M-60 -122 Q0 -104 60 -130 M-60 -152 Q0 -134 60 -160" fill="none" stroke="#FFD84A" stroke-width="9"/>
        <path d="M0 -180 L60 -70 L18 -66 Z" fill="#7A1F45" opacity=".14"/>
      </g>
      ${[-44, -27, -9, 9, 27, 44].map((x) => `<circle cx="${x}" cy="${-76 - (x * x) / 260}" r="9.5" fill="#FFF6E4" stroke="#E9D5B4" stroke-width="1.5"/>`).join('')}
      ${g.lamp(0, -174, 10)}`,
  },

  gradCap: {
    label: 'Grad cap',
    antenna: 'hide',
    turns: true,
    front: (g) => `
      <path d="M-62 -112 L62 -112 L66 -74 Q0 -52 -66 -74 Z" fill="#2B3350"/>
      <path d="M-66 -74 Q0 -52 66 -74 L65 -82 Q0 -60 -65 -82 Z" fill="#46517A"/>
      <path d="M0 -92 L104 -120 L104 -114 L0 -86 L-104 -114 L-104 -120 Z" fill="#1D2338"/>
      <path d="M0 -148 L104 -120 L0 -92 L-104 -120 Z" fill="#3A4468" stroke="#3A4468" stroke-width="3" stroke-linejoin="round"/>
      <path d="M0 -120 Q46 -122 80 -112 L81 -84" fill="none" stroke="#FFD84A" stroke-width="4" stroke-linecap="round"/>
      <path d="M76 -86 L86 -86 L89 -62 L73 -62 Z" fill="#FFD84A" stroke="#E0A92E" stroke-width="1.5" stroke-linejoin="round"/>
      ${g.lamp(0, -121, 6)}`,
  },

  headphones: {
    label: 'Headphones',
    turns: true,
    front: (g) => `
      <path d="${g.arch(9)}" fill="none" stroke="#33405A" stroke-width="13" stroke-linecap="round"/>
      <path d="${g.arch(12)}" fill="none" stroke="#6C7FA6" stroke-width="3" stroke-linecap="round"/>`,
    side: () => `
      <rect x="-15" y="-31" width="30" height="62" rx="14" fill="#33405A"/>
      <rect x="-9" y="-23" width="18" height="46" rx="9" fill="#FF7A66"/>
      <rect x="-5" y="-17" width="5" height="22" rx="2.5" fill="#fff" opacity=".4"/>`,
  },

  crown: {
    label: 'Crown',
    antenna: 12,
    back: () => `<path d="M-62 -84 L-62 -112 L-32 -100 L0 -112 L32 -100 L62 -112 L62 -84 Z" fill="#B87A16" stroke="#B87A16" stroke-width="4" stroke-linejoin="round"/>`,
    front: () => `
      <path d="M-62 -76 L-70 -122 L-38 -98 L0 -124 L38 -98 L70 -122 L62 -76 Q0 -58 -62 -76 Z" fill="#FFC93C" stroke="#E8A317" stroke-width="3" stroke-linejoin="round"/>
      <path d="M-62 -76 Q0 -58 62 -76 L64 -87 Q0 -69 -64 -87 Z" fill="#E8A317"/>
      <path d="M-60 -108 L-55 -92" stroke="#FFF1B8" stroke-width="4" stroke-linecap="round"/>
      <circle cx="-70" cy="-124" r="6" fill="#FFE08A"/><circle cx="70" cy="-124" r="6" fill="#FFE08A"/><circle cx="0" cy="-126" r="6" fill="#FFE08A"/>
      <path d="M0 -102 L9 -92 L0 -82 L-9 -92 Z" fill="#FF5C7A"/>
      <circle cx="-38" cy="-88" r="5" fill="#4FB8FF"/><circle cx="38" cy="-88" r="5" fill="#4FB8FF"/>`,
  },

  beanie: {
    label: 'Beanie',
    antenna: 'hide',
    front: (g) => {
      const w = g.width(-54) + 5;
      const top = g.top - 26;
      const ribs = [-0.78, -0.52, -0.26, 0, 0.26, 0.52, 0.78];
      return `
        <circle cx="0" cy="${top - 7}" r="17" fill="#FFF6E4" stroke="#E9D5B4" stroke-width="2"/>
        <path d="M${-w} -58 C${-w} ${top + 14} ${-w * 0.62} ${top} 0 ${top} C${w * 0.62} ${top} ${w} ${top + 14} ${w} -58 Z" fill="#EF6C57"/>
        <g fill="none" stroke="#C94B3B" stroke-width="3" stroke-linecap="round" opacity=".55">
          ${ribs.map((k) => `<path d="M${k * w * 0.97} -66 Q${k * w * 0.86} ${top + 26} ${k * w * 0.45} ${top + 9 + k * k * 8}"/>`).join('')}
        </g>
        <path d="M${-w + 3} -60 Q0 -47 ${w - 3} -60" fill="none" stroke="#D95543" stroke-width="25" stroke-linecap="round"/>
        <path d="M${-w + 3} -67 Q0 -54 ${w - 3} -67" fill="none" stroke="#FF9A86" stroke-width="3" stroke-linecap="round" opacity=".7"/>
        ${g.lamp(0, -53, 7)}`;
    },
  },

  chefHat: {
    label: 'Chef hat',
    antenna: 'hide',
    front: (g) => `
      <g fill="#FFFDF8" stroke="#D3CCBF" stroke-width="3" stroke-linejoin="round">
        <path d="M-52 -104 C-88 -106 -86 -154 -48 -148 C-40 -178 40 -178 48 -148 C86 -154 88 -106 52 -104 Z"/>
        <path d="M-54 -112 L54 -112 L56 -76 Q0 -58 -56 -76 Z"/>
      </g>
      <path d="M-28 -114 Q-34 -130 -30 -142 M0 -112 L0 -140 M28 -114 Q34 -130 30 -142" fill="none" stroke="#D3CCBF" stroke-width="3" stroke-linecap="round"/>
      <path d="M-54 -108 Q0 -92 54 -108" fill="none" stroke="#E9E3D6" stroke-width="6"/>
      ${g.lamp(0, -84, 7)}`,
  },
};
