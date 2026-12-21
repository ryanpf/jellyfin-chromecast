import { beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { AppStatus } from '../../types/appStatus';
import type { PlaybackManager as PlaybackManagerType } from '../playbackManager';

/* eslint-disable @typescript-eslint/no-explicit-any */

const view = vi.hoisted(() => ({ status: '' }));
const actions = vi.hoisted(() => ({
    getPlaybackInfo: vi.fn(),
    reportPlaybackStopped: vi.fn()
}));

vi.mock('../documentManager', () => ({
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

vi.mock('../deviceprofileBuilder', () => ({
    getDeviceProfile: (): object => ({})
}));

vi.mock('../jellyfinActions', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    getPlaybackInfo: actions.getPlaybackInfo,
    reportPlaybackProgress: vi.fn(),
    reportPlaybackStart: vi.fn(),
    reportPlaybackStopped: actions.reportPlaybackStopped
}));

const listeners: Record<string, ((event: any) => unknown)[]> = {};
let playerState = 'IDLE';
let currentTime = 0;
let PlaybackManager: typeof PlaybackManagerType;
let changeStream: (state: any, ticks: number, params?: any) => Promise<void>;
let getCurrentPositionTicks: (state: any) => number;
let identify: () => void;
const sendCustomMessage = vi.fn();

const emit = async (type: string, event: object = {}): Promise<void> => {
    await Promise.all((listeners[type] ?? []).map((l) => l(event)));
};

beforeAll(async () => {
    const playerManager = {
        addEventListener: (type: string, listener: () => void): void => {
            (listeners[type] ??= []).push(listener);
        },
        getCurrentTimeSec: (): number => currentTime,
        getMediaInformation: (): object => ({
            customData: { canClientSeek: true }
        }),
        getPlayerState: (): string => playerState,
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
        sendCustomMessage,
        setLoggerLevel: vi.fn(),
        start: vi.fn()
    };
    // Enums whose values equal their names
    const names = (): any =>
        new Proxy({}, { get: (_target, name): string => String(name) });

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

    ({ changeStream } = await import('../maincontroller'));
    ({ PlaybackManager } = await import('../playbackManager'));
    ({ getCurrentPositionTicks } = await import('../../helpers'));

    const { CommandHandler } = await import('../commandHandler');

    identify = (): void => {
        CommandHandler.IdentifyHandler();
    };
});

beforeEach(() => {
    vi.clearAllMocks();
    actions.reportPlaybackStopped.mockResolvedValue(undefined);
    PlaybackManager.resetPlaylist();
    PlaybackManager.playbackState.isChangingStream = false;
    PlaybackManager.playbackState.mediaType = 'Video';
    playerState = 'PLAYING';
    view.status = AppStatus.PlayingWithControls;
});

describe('idle screen', () => {
    test('stays away when changing streams aborts the old one', async () => {
        PlaybackManager.playbackState.isChangingStream = true;
        playerState = 'IDLE';
        view.status = AppStatus.Backdrop;

        await emit('ABORT');

        expect(view.status).toBe(AppStatus.Backdrop);
    });

    test('stays away when an abort arrives during playback', async () => {
        await emit('ABORT');

        expect(view.status).toBe(AppStatus.PlayingWithControls);
    });

    test('is shown when an abort leaves nothing playing', async () => {
        playerState = 'IDLE';

        await emit('ABORT');

        expect(view.status).toBe(AppStatus.Waiting);
    });

    test('is shown when playback is stopped', async () => {
        playerState = 'IDLE';

        await emit('MEDIA_FINISHED', { endedReason: 'STOPPED' });

        expect(view.status).toBe(AppStatus.Waiting);
    });

    test.each([
        ['Video', AppStatus.PlayingWithControls],
        ['Audio', AppStatus.Audio]
    ])('is replaced once %s plays', async (mediaType, expected) => {
        PlaybackManager.playbackState.mediaType = mediaType;
        view.status = AppStatus.Waiting;

        await emit('PLAYING');

        expect(view.status).toBe(expected);
    });

    test.each(['BUFFERING', 'LOADING', 'PLAYING', 'PAUSED'])(
        'stays away when a sender connects while %s',
        (state) => {
            playerState = state;

            identify();

            expect(view.status).toBe(AppStatus.PlayingWithControls);
        }
    );
});

describe('positions', () => {
    test('are whole ticks', () => {
        currentTime = 31.23456789;

        expect(getCurrentPositionTicks(PlaybackManager.playbackState)).toBe(
            312345679
        );
    });

    test('are whole ticks when playback stops', async () => {
        await emit('MEDIA_FINISHED', {
            currentMediaTime: 31.23456789,
            endedReason: 'STOPPED'
        });

        expect(
            actions.reportPlaybackStopped.mock.calls[0][1].PositionTicks
        ).toBe(312345679);
    });
});

describe('a failed stream change', () => {
    test.each([
        [
            'request error',
            (): Promise<object> => Promise.reject(new Error('400'))
        ],
        [
            'error code',
            (): Promise<object> => Promise.resolve({ ErrorCode: 'NotAllowed' })
        ],
        [
            'no media source',
            (): Promise<object> => Promise.resolve({ MediaSources: [] })
        ]
    ])('keeps the current stream (%s)', async (_name, response) => {
        actions.getPlaybackInfo.mockImplementation(response);

        await changeStream(PlaybackManager.playbackState, 1, {
            AudioStreamIndex: 2
        });

        expect(PlaybackManager.playbackState.isChangingStream).toBe(false);
        expect(view.status).toBe(AppStatus.PlayingWithControls);
    });
});
