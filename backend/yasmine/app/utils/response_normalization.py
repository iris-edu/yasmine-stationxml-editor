# 2026-12-31, version 4.4.0-beta: ISTI, Xander
# ****************************************************************************
#
# Report library PolesZeros stages whose A0 does not normalize the stage.
#
# ****************************************************************************/

from obspy.core.inventory.response import PolesZerosResponseStage

from yasmine.app.utils.stationxml_strict_validation import _pz_response

# Same tolerance as the strict validation check on |H(fn)|.
A0_TOLERANCE = 0.01


def stage_normalization_warnings(response):
    """Warnings for analog PolesZeros stages where |H(fn)| is not 1.

    The response is not changed. Evalresp recomputes A0 itself unless the stage
    gain frequency, the normalization frequency and the overall sensitivity
    frequency are all the same. Only then does a wrong library A0 scale the
    overall sensitivity (issue #47), so other stages are not reported.
    """
    warnings = []
    sensitivity = response.instrument_sensitivity
    for stage in response.response_stages or []:
        if not isinstance(stage, PolesZerosResponseStage):
            continue
        pz_type = stage.pz_transfer_function_type or ''
        frequency = stage.normalization_frequency
        a0 = stage.normalization_factor
        if not pz_type.startswith('LAPLACE') or not a0 or not frequency:
            continue
        if frequency != stage.stage_gain_frequency:
            continue
        if sensitivity is None or frequency != sensitivity.frequency:
            continue
        value = _pz_response(stage.poles, stage.zeros, a0, frequency, pz_type, None)
        if value is None or abs(abs(value) - 1.0) <= A0_TOLERANCE:
            continue
        warnings.append(
            'Stage %s: the library normalization factor A0 = %.6g does not match its poles '
            'and zeros (amplitude %.4g at %.6g Hz, expected 1). The overall sensitivity may be '
            'wrong by the same factor. Please check this response before saving it.' % (
                stage.stage_sequence_number, a0, abs(value), frequency,
            )
        )
    return warnings
