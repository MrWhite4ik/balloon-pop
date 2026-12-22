import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BossComponent } from './boss.component';
import { BossFight } from '../../boss/boss-fight';
import { BOSS_ART } from '../../chicken/chicken-art';
import { DEFAULT_GAME_RULES } from '../../game-rules';

describe('BossComponent', () => {
  let fixture: ComponentFixture<BossComponent>;
  let page: HTMLElement;
  let fight: BossFight;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [BossComponent] }).compileComponents();
    fixture = TestBed.createComponent(BossComponent);
    fight = new BossFight(DEFAULT_GAME_RULES.boss, { left: 0, top: 64, right: 1280, bottom: 800 });
    fixture.componentRef.setInput('fight', fight);
    fixture.detectChanges();
    page = fixture.nativeElement;
  });

  const boss = () => page.querySelector('button.boss') as HTMLButtonElement;
  const has = (src: string) => page.querySelector(`img[src="${src}"]`) !== null;

  it('is where the fight says he is, with his cannon out', () => {
    fight.x = 300;
    fight.y = 250;
    fight.facing = 'right';
    fixture.detectChanges();
    expect(boss().style.getPropertyValue('--x')).toBe('300px');
    expect(boss().style.getPropertyValue('--y')).toBe('250px');
    expect((page.querySelector('.body') as HTMLElement).style.getPropertyValue('--turn')).toBe('-1');
    expect(has(BOSS_ART.body)).toBeTrue();
    expect(has(BOSS_ART.cannon)).toBeTrue();
  });

  it('has a file for every picture', async () => {
    for (const src of [BOSS_ART.body, BOSS_ART.cannon, BOSS_ART.cannonHot, BOSS_ART.flame, BOSS_ART.bolt]) {
      expect((await fetch(`/${src}`)).ok).withContext(src).toBeTrue();
    }
  });

  it('shows his health', () => {
    for (let i = 0; i < DEFAULT_GAME_RULES.boss.maxHp / 2; i++) fight.hit();
    fixture.detectChanges();
    expect(page.textContent).toContain('Captain Steelbutt');
    const bar = page.querySelector('[role=progressbar]') as HTMLElement;
    expect(bar.getAttribute('aria-valuenow')).toBe('50');
    expect((bar.firstElementChild as HTMLElement).style.width).toBe('50%');
  });

  it('glows and tells you to shoot when he is too hot', () => {
    expect(has(BOSS_ART.cannonHot)).toBeFalse();
    expect(page.textContent).not.toContain('double damage');
    fight.action = 'overheat';
    fixture.detectChanges();
    expect(has(BOSS_ART.cannonHot)).toBeTrue();
    expect(page.textContent).toContain('double damage');
  });

  it('puffs at every egg', () => {
    expect(page.querySelector('.puff')).toBeNull();
    fight.fired = 1;
    fixture.detectChanges();
    const first = page.querySelector('.puff');
    expect(first).not.toBeNull();
    fight.fired = 2;
    fixture.detectChanges();
    expect(page.querySelector('.puff')).not.toBe(first);
  });

  it('asks to be shot at when clicked, and keeps the click from the field', () => {
    let aimed = 0;
    fixture.componentInstance.bossAimed.subscribe(() => aimed++);
    const fieldClicks = jasmine.createSpy('field click');
    page.addEventListener('click', fieldClicks);
    boss().click();
    expect(aimed).toBe(1);
    expect(fieldClicks).not.toHaveBeenCalled();
  });

  it('blows up into feathers and bolts and drops a golden egg when he is beaten', () => {
    while (fight.hp > 0) fight.hit();
    fixture.detectChanges();
    expect(has(BOSS_ART.body)).toBeFalse();
    expect(page.querySelectorAll('.feather').length).toBeGreaterThan(8);
    expect(page.querySelectorAll('.bolt').length).toBeGreaterThan(8);
    expect(page.querySelector('.golden-egg')).not.toBeNull();
    expect(boss().disabled).toBeTrue();
  });
});
