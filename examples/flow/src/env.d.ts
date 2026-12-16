import "vue";

// The data attribute each demo's step screen carries.
declare module "vue" {
  interface HTMLAttributes {
    "data-step"?: string;
  }
}
