import bannerUrl from '../img/banner.svg';
import spinnerUrl from '../img/spinner.png';

export interface PlayerImageUrls {
    banner: string;
    spinner: string;
}

/**
 * Give the player its images: spinner, watermark and the logo shown in the
 * playback controls.
 *
 * These are set here instead of in the stylesheet because a url() inside a
 * custom property is resolved where the property is used, in the player's
 * shadow DOM, against the page address. A path relative to the stylesheet
 * then points at the receiver's root, where the images aren't.
 * @param body - the page body, which holds the controls' logo
 * @param player - the cast-media-player element
 * @param urls - image addresses, resolved against the page by the bundler
 */
export function setPlayerImages(
    body: HTMLElement,
    player: HTMLElement | null,
    urls: PlayerImageUrls = { banner: bannerUrl, spinner: spinnerUrl }
): void {
    const banner = `url("${urls.banner}")`;

    body.style.setProperty('--playback-logo-image', banner);
    player?.style.setProperty('--watermark-image', banner);
    player?.style.setProperty('--spinner-image', `url("${urls.spinner}")`);
}
