declare module 'circomlibjs' {
  export function poseidon(inputs: (bigint | number)[]): bigint;
  export function mimc7(inputs: (bigint | number)[]): bigint;
}