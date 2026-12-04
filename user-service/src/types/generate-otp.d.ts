declare module "generate-otp" {
  export function generate(length?: number): string;

  const otpGenerator: {
    generate: (length?: number) => string;
  };

  export default otpGenerator;
}
