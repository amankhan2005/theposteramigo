/**
 * The logo. variant is the colour of its words: "dark" for white backgrounds, "light" for black ones.
 * The files are in public/brand. Replace them there and the whole site follows.
 */
export default function Logo({ variant = 'dark', className = '', ...props }) {
  return <img src={variant === 'light' ? '/brand/logo-light.svg' : '/brand/logo.svg'} alt="The Poster Amigo" width="1414" height="588" className={`w-auto ${className}`} {...props} />;
}
