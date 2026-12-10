// Public tokens, exported through src/modules/accounts/frameworks/index.ts
export const REGISTER_USE_CASE = Symbol('REGISTER_USE_CASE');
export const SIGN_IN_USE_CASE = Symbol('SIGN_IN_USE_CASE');
export const FIND_USERNAMES_USE_CASE = Symbol('FIND_USERNAMES_USE_CASE');
export const TOKEN_VERIFIER = Symbol('TOKEN_VERIFIER');

// Internal tokens used only within the accounts module
export const USER_REPOSITORY = Symbol('USER_REPOSITORY');
export const PASSWORD_HASHER = Symbol('PASSWORD_HASHER');
export const TOKEN_ISSUER = Symbol('TOKEN_ISSUER');
export const ID_GENERATOR = Symbol('ID_GENERATOR');
export const JWT_CONFIG = Symbol('JWT_CONFIG');
