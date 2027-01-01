"use client";
import { T } from "@/shared/language";

import { Star } from "lucide-react";
import { useState } from "react";

const scores = [1, 2, 3, 4, 5];

export function Stars({ value }: { value: number }) {
  return (
    <span role="img" aria-label={value + " out of 5 stars"} className="inline-flex gap-0.5">
      {scores.map(score => (
        <Star key={score} size={16} aria-hidden
          className={score <= value ? "fill-amber-400 text-amber-600" : "text-slate-400"} />
      ))}
    </span>
  );
}

export function RatingInput({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const [hover, setHover] = useState(0);
  return (
    <fieldset>
      <legend className="font-medium"><T en="Your rating" vi="Điểm của bạn" /></legend>
      <div className="flex items-center w-fit" onMouseLeave={() => setHover(0)}>
        {scores.map(score => (
          <label key={score} className="relative grid size-11 place-items-center cursor-pointer"
            onMouseEnter={() => setHover(score)}>
            <input type="radio" name="rating" value={score} required checked={value === score}
              onChange={() => onChange(score)} onFocus={() => setHover(0)}
              aria-label={score + (score === 1 ? " star" : " stars")} className="peer sr-only" />
            <Star size={30} aria-hidden className={"rounded-sm peer-focus-visible:outline-2 peer-focus-visible:outline-brand " +
              (score <= (hover || value) ? "fill-amber-400 text-amber-600" : "text-slate-400")} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
