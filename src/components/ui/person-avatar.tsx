import Image from "next/image";
export function PersonAvatar({ name, src }: { name: string; src?: string }) {
  return src ? (
    <Image
      unoptimized
      src={src}
      alt={name}
      width={44}
      height={44}
      className="size-11 rounded-full object-cover"
    />
  ) : (
    <span
      aria-label={name}
      role="img"
      className="grid size-11 place-items-center bg-blue/20 text-cyan rounded-full font-semibold"
    >
      {name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((s) => s[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}
