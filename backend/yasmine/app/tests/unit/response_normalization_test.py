# 2026-12-31, version 4.4.0-beta: ISTI, Xander
import tempfile
import unittest
from unittest import mock

from obspy.core.inventory.response import (
    CoefficientsTypeResponseStage,
    InstrumentSensitivity,
    PolesZerosResponseStage,
    Response,
)

from yasmine.app.helpers.nrl.nrl_helper import NrlHelper
from yasmine.app.utils.response_normalization import stage_normalization_warnings

# SeismoWave MB3a from NRL v2: A0 is 10 times too small (issue #47).
MB3A_A0 = 7017.68


def _sensor(a0=MB3A_A0, gain_frequency=1.0, pz_type='LAPLACE (RADIANS/SECOND)'):
    stage = PolesZerosResponseStage(
        1, 0.02, gain_frequency, 'Pa', 'V', pz_type, 1.0,
        [0j, -1156.25 + 0j],
        [-0.062834 + 0j, -142.122 - 706.193j, -142.122 + 706.193j, -156.25 + 0j],
        normalization_factor=a0,
    )
    return Response(
        instrument_sensitivity=InstrumentSensitivity(0.02, 1.0, 'Pa', 'V'),
        response_stages=[stage],
    )


def _datalogger():
    stage = CoefficientsTypeResponseStage(
        1, 1000.0, 0.0, 'V', 'count', 'DIGITAL', numerator=[1.0], denominator=[],
        decimation_input_sample_rate=100.0, decimation_factor=1,
        decimation_offset=0, decimation_delay=0.0, decimation_correction=0.0,
    )
    return Response(
        instrument_sensitivity=InstrumentSensitivity(1000.0, 1.0, 'V', 'count'),
        response_stages=[stage],
    )


class StageNormalizationWarningsTest(unittest.TestCase):
    def test_wrong_a0_is_reported_and_not_changed(self):
        response = _sensor()
        warnings = stage_normalization_warnings(response)
        self.assertEqual(len(warnings), 1)
        self.assertIn('Stage 1', warnings[0])
        self.assertIn('amplitude 0.1 at 1 Hz', warnings[0])
        self.assertEqual(response.response_stages[0].normalization_factor, MB3A_A0)

    def test_stages_that_do_not_affect_the_sensitivity_are_not_reported(self):
        other_frequency = _sensor()
        other_frequency.instrument_sensitivity.frequency = 5.0
        cases = {
            'consistent': _sensor(a0=MB3A_A0 * 10),
            'other gain frequency': _sensor(gain_frequency=5.0),
            'other sensitivity frequency': other_frequency,
            'digital': _sensor(pz_type='DIGITAL (Z-TRANSFORM)'),
            'missing': _sensor(a0=None),
        }
        for name, response in cases.items():
            with self.subTest(name):
                self.assertEqual(stage_normalization_warnings(response), [])


class NrlOfflineWarningTest(unittest.TestCase):
    def _helper(self, sensor):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        helper = NrlHelper(root_folder=folder.name)

        def combine(sensor_resp, datalogger_resp, *_):
            datalogger_resp.response_stages[0].stage_sequence_number = 2
            datalogger_resp.response_stages.insert(0, sensor_resp.response_stages[0])
            datalogger_resp.instrument_sensitivity.input_units = 'Pa'
            return datalogger_resp

        helper.nrl = mock.Mock()
        helper.nrl._get_response.side_effect = lambda kind, keys: (
            (sensor() if kind == 'sensors' else _datalogger()), 'RESP'
        )
        helper.nrl._combine_sensor_datalogger.side_effect = combine
        helper.generate_channel_response_plot = mock.Mock(return_value='p.png')
        helper.generate_channel_response_csv = mock.Mock(return_value='p.csv')
        return helper

    def test_library_a0_is_kept_in_the_channel_response(self):
        response = self._helper(_sensor).get_channel_response_obj(['s'], ['d'])
        self.assertEqual(response.response_stages[0].normalization_factor, MB3A_A0)
        self.assertAlmostEqual(response.instrument_sensitivity.value, 2.0, places=2)

    def test_preview_carries_the_warning(self):
        result = self._helper(_sensor).get_sensor_response_and_plot(['s'], ['d'], None, None)
        self.assertTrue(result['success'])
        self.assertEqual(len(result['warnings']), 1)

    def test_preview_has_no_warning_for_a_good_response(self):
        helper = self._helper(lambda: _sensor(a0=MB3A_A0 * 10))
        result = helper.get_sensor_response_and_plot(['s'], ['d'], None, None)
        self.assertEqual(result['warnings'], [])

    def test_failed_recalculation_is_reported(self):
        helper = self._helper(lambda: _sensor(a0=MB3A_A0 * 10))
        helper._recalculate_sensitivity = mock.Mock(side_effect=ValueError('evalresp failed'))
        _, warnings = helper.get_channel_response_with_warnings(['s'], ['d'])
        self.assertEqual(len(warnings), 1)
        self.assertIn('evalresp failed', warnings[0])


if __name__ == '__main__':
    unittest.main()
