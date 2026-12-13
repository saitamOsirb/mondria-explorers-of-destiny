import {registerHooks} from 'node:module';
import {existsSync} from 'node:fs';
registerHooks({resolve(specifier,context,nextResolve){
  if (specifier.endsWith('.js') && context.parentURL?.startsWith('file:')) {
    const url=new URL(specifier.replace(/\.js$/,'.ts'),context.parentURL);
    if (existsSync(url)) return nextResolve(url.href,context);
  }
  return nextResolve(specifier,context);
}});
