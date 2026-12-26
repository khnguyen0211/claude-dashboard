// The values a shader is given. Apart from gl-parts.ts because it needs no browser: what the camera sees is tested in Node.
export type Uniforms = Readonly<Record<string, number | readonly number[]>>;
