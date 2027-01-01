import { readPolicies } from "@/lib/policy-backend";

/** Every version of the Terms and the Privacy policy, with its text and how many people answered it. */
export const GET = () => readPolicies();
