import { vi } from 'vitest';
import type { CommandHandler as CommandHandlerType } from '../commandHandler';
import type * as MainController from '../maincontroller';
import type { PlaybackManager as PlaybackManagerType } from '../playbackManager';
import type * as Helpers from '../../helpers';

/* eslint-disable @typescript-eslint/no-explicit-any */

export const view = { status: '' };
export const player = { currentTime: 0, state: 'IDLE' };
export const actions = {
    getPlaybackInfo: vi.fn(),
    reportPlaybackStopped: vi.fn()
};

const listeners: Record<string, ((event: any) => unknown)[]> = {};

export const emit = async (type: string, event: object = {}): Promise<void> => {
    await Promise.all((listeners[type] ?? []).map((l) => l(event)));
};

// Enums whose values equal their names
const names = (): any =>
    new Proxy({}, { get: (_target, name): string => String(name) });

/**
 * Load the receiver with a fake Cast framework, so tests can fire player
 * events and check which screen it shows.
 * @returns the receiver's modules
 */
export async function loadReceiver(): Promise<{
    CommandHandler: typeof CommandHandlerType;
    helpers: typeof Helpers;
    maincontroller: typeof MainController;
    PlaybackManager: typeof PlaybackManagerType;
}> {
    vi.doMock('../documentManager', () => ({
        DocumentManager: {
            clearBackdropInterval: vi.fn(),
            getAppStatus: (): string => view.status,
            setAppStatus: (status: string): void => {
                view.status = status;
            },
            setDetailImage: vi.fn(),
            setLogo: vi.fn(),
            setPlayerBackdrop: vi.fn(),
            setWaitingBackdrop: vi.fn(),
            startBackdropInterval: vi.fn()
        }
    }));
    vi.doMock('../deviceprofileBuilder', () => ({
        getDeviceProfile: (): object => ({})
    }));
    vi.doMock('../jellyfinActions', async (importOriginal) => ({
        ...(await importOriginal<object>()),
        getPlaybackInfo: actions.getPlaybackInfo,
        reportPlaybackProgress: vi.fn(),
        reportPlaybackStart: vi.fn(),
        reportPlaybackStopped: actions.reportPlaybackStopped
    }));

    const playerManager = {
        addEventListener: (type: string, listener: () => void): void => {
            (listeners[type] ??= []).push(listener);
        },
        getCurrentTimeSec: (): number => player.currentTime,
        getMediaInformation: (): object => ({
            customData: { canClientSeek: true }
        }),
        getPlayerState: (): string => player.state,
        load: vi.fn(),
        play: vi.fn(),
        setMediaInformation: vi.fn(),
        stop: vi.fn()
    };
    const context = {
        addCustomMessageListener: vi.fn(),
        addEventListener: vi.fn(),
        getPlayerManager: (): object => playerManager,
        getSenders: (): object[] => [],
        sendCustomMessage: vi.fn(),
        setLoggerLevel: vi.fn(),
        start: vi.fn()
    };

    vi.stubGlobal('window', {
        addEventListener: vi.fn(),
        MaxBitrate: 1000000
    });
    vi.stubGlobal('cast', {
        framework: {
            CastReceiverContext: { getInstance: (): object => context },
            CastReceiverOptions: Object,
            events: { category: names(), EventType: names() },
            LoggerLevel: names(),
            messages: { Command: names(), PlayerState: names() },
            PlaybackConfig: Object,
            ShakaVariant: names(),
            system: { EventType: names() },
            ui: {
                Controls: {
                    getInstance: (): object => ({
                        assignButton: vi.fn(),
                        clearDefaultSlotAssignments: vi.fn()
                    })
                },
                ControlsButton: names(),
                ControlsSlot: names()
            }
        }
    });

    const maincontroller = await import('../maincontroller');
    const { PlaybackManager } = await import('../playbackManager');
    const { CommandHandler } = await import('../commandHandler');
    const helpers = await import('../../helpers');

    return { CommandHandler, helpers, maincontroller, PlaybackManager };
}
