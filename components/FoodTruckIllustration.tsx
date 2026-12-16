import type { Ref } from 'react';
import styles from './FoodTruckIllustration.module.css';

export function FoodTruckIllustration({ ref }: { ref: Ref<SVGSVGElement> }) {
  return (
    <svg
      ref={ref}
      viewBox="8 18 380 210"
      aria-hidden="true"
      focusable="false"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <g fill="#37685e">
        <path
          opacity=".14"
          d="M72 186C72 177 137 175 202 176S379 175 379 181C379 187 339 194 314 197Q294 200 266 198L111 193Q72 191 72 186Z"
        />
        <ellipse opacity=".12" cx="120" cy="191" rx="22" ry="2.5" />
        <ellipse opacity=".12" cx="279" cy="196" rx="25" ry="3" />
      </g>
      <g data-road="" stroke="#87bfa0" strokeWidth="4">
        <path className={styles.road} d="M10 213h380" strokeDasharray="18 22" />
        <path d="M22 112h34m-18 15h18m-32 15h27" />
      </g>

      <path fill="#142f35" d="M84 145h271v26l-70 13-201-9Z" />
      <g fill="#182e35">
        <ellipse cx="165" cy="166" rx="22" ry="21" />
        <ellipse cx="330" cy="164" rx="22" ry="23" />
      </g>
      <g className={styles.truckBody}>
        {/* Box front and roof */}
        <path fill="#17735c" d="M79 64 136 49l155-6v110l-77 27Z" />
        <path
          fill="#a2e6bb"
          d="M76 67q0-9 9-12l46-12q5-2 12-2l136-4q12 0 12 7l-75 16Z"
        />
        {/* Inset cab behind the near side of the box. */}
        <g transform="translate(12 -4)">
          <path
            fill="#76dba4"
            d="M215 81q1-5 11-7l45-9 34-1q10 0 14 8l-48 8Z"
          />
          <path
            fill="#39af80"
            d="M213 181V87q0-10 10-10l43-1q8 0 12 9l17 39 17 13v48Z"
          />
          <path fill="#125c50" d="m223 87 40-1 15 36-55-1Z" />
          <path fill="#bce9ec" d="M227 91h33l11 27-44-1Z" />
          <path fill="#80bfc8" d="M227 91h24l-17 26h-7Z" />
          <path fill="#1b876b" d="M271 77 314 71q7 0 11 9l16 38-49 5Z" />
          <path fill="#133e43" d="m278 83 42-5 17 40-43 5Z" />
          <path fill="#96d4df" d="m284 87 33-4 13 32-34 4Z" />
          <path fill="#d4f5ef" d="m295 86 12-2 16 32-12 1Z" />
          <path stroke="#186e5a" strokeWidth="3" d="M219 85v74m8-29h10" />
          <rect x="270" y="108" width="12" height="19" rx="4" fill="#224648" />
          <path fill="#4fc490" d="M292 123 340 117 358 131 305 140Z" />
          <path fill="#278d70" d="m305 139 53-8 4 43-57 10Z" />
          <path fill="#153d41" d="m317 144 30-5-2 19-25 4Z" />
          <path stroke="#588881" strokeWidth="2" d="m322 149 20-3m-19 9 18-3" />
          <path
            fill="#fff4bd"
            d="m294 144 19 1 2 10-17-1Zm57-5 8-2 1 10-9 2Z"
          />
          <path fill="#1a4244" d="m285 176 22 1 57-10v11l-57 10-22-2Z" />
          <path fill="#c7e4db" d="m325 172 17-3v7l-17 3Z" />
        </g>
        {/* Serving side */}
        <path fill="#43b786" d="M76 68q0-8 9-8l123-5q12 0 12 11v116L76 169Z" />
        <path fill="#29996f" d="m76 146 144 9v27L76 169Z" />
        <path fill="#d4fff0" d="m76 141 144 8v4l-144-8Z" />
        <path fill="#163f40" d="M93 81h108v50l-108-3Z" />
        <path fill="#326261" d="M98 96h98v31l-98-3Z" />
        <path
          fill="#ffcb59"
          d="M111 128v-16l3-3v-5h5v5l3 3v16ZM150 129l2-25h19l-3 25Z"
        />
        <path
          fill="#fff5db"
          d="M153 129l-2-20h18l-2 20ZM176 129l2-19h12l-2 19Z"
        />
        <path fill="#12483f" d="M195 133 204 127v5l-9 6Z" />
        <path fill="#fff8df" d="m93 124 111 3-9 6-112-4Z" />
        <path fill="#1c6555" d="m83 129 112 4v5l-112-4Z" />
        <g transform="matrix(1 -.025 0 1 81 90)">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <g key={i} transform={`translate(${i * 17} 0)`}>
              <path
                fill={i % 2 ? '#fff9e7' : '#ffcc52'}
                d="M0 0 11-19h17L17 0Z"
              />
              <path
                fill={i % 2 ? '#efe6cb' : '#e99b2b'}
                d="M0 0h17v3a8.5 8 0 0 1-17 0Z"
              />
            </g>
          ))}
        </g>
        <path fill="#103e36" d="M222 174 229 171v9l-7 3Z" />
        <path fill="#174e47" d="m72 162 150 12v9L72 170Z" />
        <path stroke="#f66b40" strokeWidth="5" d="M79 151v7" />
      </g>
      {[116, 275].map((x, i) => (
        <g
          key={x}
          transform={`translate(${x} ${i ? 172 : 169}) scale(${i ? 1 : 0.9})`}
        >
          <path fill="#174e47" d="M-29 1a29 31 0 0 1 58 0Z" />
          <path fill="#142f35" d="M0-25h8a22 25 0 0 1 0 50H0Z" />
          <g transform="scale(.86 1)">
            <circle r="25" fill="#253f48" />
            <circle r="17" fill="#d3e5e6" />
            <circle
              className={styles.wheel}
              r="11"
              stroke="#55727a"
              strokeWidth="7"
              strokeDasharray="3 5.64"
              strokeLinecap="butt"
              fill="none"
            />
            <circle r="5" fill="#293e49" />
          </g>
        </g>
      ))}
    </svg>
  );
}
