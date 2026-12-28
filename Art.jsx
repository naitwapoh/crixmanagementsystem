import React from "react";
export default function Art({ i }) {
  return (
    <svg
      className="art"
      viewBox="0 0 180 120"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.15"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <defs>
        <pattern
          id={"h" + i}
          width="4"
          height="4"
          patternUnits="userSpaceOnUse"
        >
          <path d="M0 4L4 0" strokeWidth=".6" />
        </pattern>
      </defs>
      {i === 0 ? (
        <g transform="translate(3 5) rotate(-9 90 60)">
          <path d="M39 42V24Q39 20 43 20H90V28H51V42M58 20V15H83V20M67 28V39M74 28V39M29 42H102V86H29ZM29 46L18 49V77L29 80M22 48V78M102 49H130L153 38V92L130 80H102ZM109 49V80M113 49V80M125 49V80M130 49V80M148 41V89M36 86V91H98V86M51 91V98H84V91M56 98L42 121M63 98L52 121M77 98L93 121M70 98L82 121M67 98V121M83 98L122 112" />
          <rect x="35" y="48" width="49" height="30" rx="3" />
          <circle cx="59" cy="63" r="11" />
          <circle cx="59" cy="63" r="7" />
          <circle cx="93" cy="53" r="3" />
          <path
            fill="url(#h0)"
            d="M114 50H124V79H114ZM131 66L147 60V87L131 79ZM89 62H97V78H89ZM42 22H87V26H42Z"
          />
        </g>
      ) : i === 1 ? (
        <g>
          <circle
            cx="119"
            cy="37"
            r="23"
            strokeDasharray="90 55"
            transform="rotate(160 119 37)"
          />
          <path d="M0 94L43 56L51 61L86 24L112 56L128 43L177 97M15 100L53 66L86 24L79 52L90 58L65 89M86 24L95 53L107 62L123 86M128 43L117 65L134 79L143 93M128 43L143 72L170 97M43 56L38 72M0 109Q45 75 93 94T180 92M20 115Q65 89 115 110M85 92Q121 74 180 105" />
          <path
            fill="url(#h1)"
            d="M86 25L79 52L89 58L60 88L73 63L56 76ZM129 46L118 65L144 93L129 69L138 73ZM91 38L97 53L108 63L118 83L101 71Z"
          />
          {Array.from({ length: 5 }, (_, j) => (
            <path key={j} d={"M" + (24 + j * 9) + " 98l26 -21 -9 13"} />
          ))}
        </g>
      ) : (
        <g transform="rotate(9 90 60)">
          <path d="M60 17H92V23H60ZM65 23V53L37 96Q32 106 45 106H109Q119 106 114 96L87 53V23M71 25V55L45 97M53 72Q65 66 77 72T100 73M121 24H144V30H121ZM125 30V88A8 8 0 0 0 141 88V30M125 55H141M128 33V52" />
          <path
            fill="url(#h2)"
            d="M42 101L57 78Q72 73 83 79T99 79L111 101ZM126 59H140V87Q134 100 126 87Z"
          />
          {[0, 1, 2, 3, 4].map((n) => (
            <path
              key={n}
              d={"M87 " + (30 + n * 5) + "h-6M141 " + (36 + n * 8) + "h-5"}
            />
          ))}
          <circle cx="76" cy="62" r="3" />
          <circle cx="84" cy="68" r="2" />
          <circle cx="106" cy="32" r="4" />
          <circle cx="112" cy="17" r="2" />
        </g>
      )}
    </svg>
  );
}
