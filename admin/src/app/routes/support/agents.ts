import { Component, inject, resource } from '@angular/core';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { SupportApi } from './support.api';
import { Agent } from './support.models';

/** Who answers customers now, and how much each has. */
@Component({
  selector: 'app-agents',
  imports: [MatSlideToggleModule, TranslatePipe, LoadProblem],
  template: `
    <p class="muted">{{ 'support.about_agents' | translate }}</p>
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="agents.reload()" />
    } @else if (agents.hasValue()) {
      @if (agents.value().length) {
        <div class="table-box">
          <table class="table">
            <thead>
              <tr>
                <th>{{ 'support.agent' | translate }}</th>
                <th class="number">{{ 'support.open_chats' | translate }}</th>
                <th>{{ 'support.gets_chats' | translate }}</th>
              </tr>
            </thead>
            <tbody>
              @for (agent of agents.value(); track agent.userId) {
                <tr>
                  <td>{{ agent.name }}</td>
                  <td class="number">{{ agent.open }}</td>
                  <td>
                    <mat-slide-toggle
                      [checked]="agent.isOn"
                      [aria-label]="agent.name"
                      (change)="turn(agent, $event.checked)"
                    />
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <p class="empty">{{ 'support.no_agents' | translate }}</p>
      }
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 12px;
      max-width: 720px;
      margin-top: 12px;
    }
  `,
})
export class Agents {
  private readonly api = inject(SupportApi);
  protected readonly agents = resource({ loader: () => this.api.agents() });
  protected readonly problem = problemOfResource(this.agents);

  protected async turn(agent: Agent, on: boolean) {
    await this.api.turn(agent.userId, on).catch(() => null);
    this.agents.reload();
  }
}
