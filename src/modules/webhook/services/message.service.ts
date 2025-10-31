import { Injectable } from '@nestjs/common';
import { entries, get } from 'lodash';
import * as messages from '../../../assets/messages.json';

type IsObject<T> = T extends object
  ? T extends ReadonlyArray<any>
    ? false
    : true
  : false;

type DeepLeafKeys<T> = T extends object
  ? {
      [K in keyof T]-?: K extends string | number
        ? IsObject<T[K]> extends true
          ? `${K}.${DeepLeafKeys<T[K]>}`
          : `${K}`
        : never;
    }[keyof T]
  : never;

@Injectable()
export class MessageService {
  getMessage(
    path: DeepLeafKeys<typeof messages>,
    ctx?: Record<string, string | number>,
  ) {
    let template = get(messages, path) as string | undefined;
    if (ctx && template) {
      entries(ctx).forEach(
        ([k, v]) => (template = template!.replaceAll(`{{${k}}}`, String(v))),
      );
    }
    return template ?? null;
  }
}
