export default function Cover({ title }: { title: string }) {
  return (
    <svg
      viewBox="1032 662 284 216"
      aria-hidden="true"
      className="w-full h-auto block"
    >
      <g id="art-37">
        <rect
          x="1032"
          y="662"
          width="284"
          height="216"
          rx="12"
          fill="#f4f4f5"
        />
        <clipPath id="art37">
          <rect x="1032" y="662" width="284" height="216" rx="12" />
        </clipPath>
        <g clipPath="url(#art37)">
          <g transform="translate(1032 662) scale(1)" fill="#09090B">
            <g transform="translate(57 24) scale(0.85)">
              <rect
                y="5"
                width="200"
                height="283"
                rx="6"
                fill="#09090B"
                opacity=".05"
              />
              <clipPath id="c0">
                <rect width="200" height="283" rx="5" />
              </clipPath>
              <g clipPath="url(#c0)">
                <rect width="200" height="283" fill="#fff" />
                <text
                  x="16"
                  y="36"
                  fontSize="20"
                  fontWeight="600"
                  letterSpacing="-.4"
                >
                  {title === "Operating systems notes"
                    ? "Operating"
                    : title.slice(0, 15)}
                </text>
                <text
                  x="16"
                  y="58"
                  fontSize="20"
                  fontWeight="600"
                  letterSpacing="-.4"
                >
                  {title === "Operating systems notes"
                    ? "systems notes"
                    : title.slice(15, 30)}
                </text>
                <rect
                  x="16"
                  y="74"
                  width="168"
                  height="62"
                  rx="4"
                  fill="#F4F4F5"
                />
                <path d="M62 105L100 86" stroke="#09090B" />
                <path d="M138 105L100 86" stroke="#09090B" />
                <path d="M42 124L62 105" stroke="#09090B" />
                <path d="M82 124L62 105" stroke="#09090B" />
                <path d="M118 124L138 105" stroke="#09090B" />
                <path d="M158 124L138 105" stroke="#09090B" />
                <circle cx="100" cy="86" r="6" fill="#09090B" />
                <circle cx="62" cy="105" r="6" fill="#09090B" />
                <circle cx="138" cy="105" r="6" fill="#2563EB" />
                <circle cx="42" cy="124" r="6" fill="#09090B" />
                <circle cx="82" cy="124" r="6" fill="#09090B" />
                <circle cx="118" cy="124" r="6" fill="#09090B" />
                <circle cx="158" cy="124" r="6" fill="#09090B" />
                <rect
                  x="16"
                  y="150"
                  width="158.2731856099097"
                  height="3"
                  rx="1.5"
                  fill="#E5E7EB"
                />
                <rect
                  x="16"
                  y="159"
                  width="142.19108226549343"
                  height="3"
                  rx="1.5"
                  fill="#E5E7EB"
                />
                <rect
                  x="16"
                  y="168"
                  width="165.2260823495791"
                  height="3"
                  rx="1.5"
                  fill="#E5E7EB"
                />
                <rect
                  x="16"
                  y="177"
                  width="92.4"
                  height="3"
                  rx="1.5"
                  fill="#E5E7EB"
                />
                <rect
                  x="16"
                  y="196"
                  width="155.98997139578194"
                  height="3"
                  rx="1.5"
                  fill="#E5E7EB"
                />
                <rect
                  x="16"
                  y="205"
                  width="141.19248280781176"
                  height="3"
                  rx="1.5"
                  fill="#E5E7EB"
                />
                <rect
                  x="16"
                  y="214"
                  width="92.4"
                  height="3"
                  rx="1.5"
                  fill="#E5E7EB"
                />
              </g>
              <rect
                width="200"
                height="283"
                rx="5"
                fill="none"
                stroke="#E5E7EB"
              />
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}
