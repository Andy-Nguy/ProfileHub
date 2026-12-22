import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { randomUUID } from 'crypto';
import { AppEventWithMeta, IAppEventMap } from './app-events.types';

@Injectable()
export class EventsService {
  constructor(private readonly eventEmitter: EventEmitter2) {}

  emit<K extends keyof IAppEventMap>(eventName: K, payload: IAppEventMap[K]): void {
    const event: AppEventWithMeta<K> = {
      ...payload,
      eventName,
      eventId: randomUUID(),
      timestamp: new Date(),
    };
    this.eventEmitter.emit(eventName, event);
  }
}
