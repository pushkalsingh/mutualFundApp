import { Component, Input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { LeaderboardRow, LeaderboardKind } from '../../core/models/leaderboard.model';
import { shortSchemeType } from '../../shared/utils/scheme-type.util';
import { TableExportButtonsComponent } from '../../shared/components/table-export-buttons.component';

@Component({
  selector: 'app-leaderboard-table',
  standalone: true,
  imports: [RouterLink, DecimalPipe, TableExportButtonsComponent],
  templateUrl: './leaderboard-table.component.html',
  styleUrl: './leaderboard-table.component.scss',
})
export class LeaderboardTableComponent {
  @Input({ required: true }) rows: LeaderboardRow[] = [];
  @Input() showBeatNifty = false;
  @Input() periodLabel = '6M';
  // Each leaderboard "kind" gets its own alternate-row color pattern (see
  // component scss) so the three/four leaderboards feel visually distinct
  // from each other, not just differently-sorted copies of one table.
  @Input() kind: LeaderboardKind = 'corrected';

  shortType = shortSchemeType;
}
