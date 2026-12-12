import io
import random
import unittest
from contextlib import redirect_stdout
from unittest.mock import patch

from board import Cell
from cli import TerminalGame
from game import Game
from player import HandCard


class TerminalTests(unittest.TestCase):
    def test_scripted_six_step_turn_runs_to_user_exit(self):
        game = Game("A", "B", rng=random.Random(9))
        game.board.cells = [Cell("empty", index) for index in range(25)]
        responses = []
        for index in range(6):
            responses.extend(("1", str(index)))
        responses.append("n")
        with patch("builtins.input", side_effect=responses), redirect_stdout(io.StringIO()) as output:
            TerminalGame(game).run()
        self.assertIn("Game ended by player", output.getvalue())
        self.assertEqual(6, game.current_step)

    def test_alcoholic_invalid_discards_retry_without_rerolling(self):
        game = Game("A", "B", rng=random.Random(9))
        game.p1.figure_id = 211
        game.p1.hand = [HandCard(1), HandCard(2), HandCard(3)]
        game.board.cells[0] = Cell("magic", 0, 18)
        terminal = TerminalGame(game)
        with patch.object(game.rng, "choice", return_value=0) as choose, patch.object(terminal, "_read_indices", side_effect=[(0, 0), (0, 1)]), redirect_stdout(io.StringIO()):
            terminal._open_action(game.p1)
        self.assertEqual(1, choose.call_count)
        self.assertEqual([3, 18], game.p1.hand_ids)


if __name__ == "__main__":
    unittest.main()
